import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy, limit, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import useBatches from '../hooks/useBatches';
import { Users, Calendar as CalendarIcon, DollarSign, AlertTriangle, Plus, Activity, TrendingUp } from 'lucide-react';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import SessionWeekTracker from '../components/SessionWeekTracker';
import AddSessionModal from '../components/AddSessionModal';
import getWeekStart from '../utils/getWeekStart';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { format, subWeeks } from 'date-fns';
import toast from 'react-hot-toast';

const Dashboard = () => {
  const { userProfile, user } = useAuth();
  const isAdmin = userProfile?.role === 'admin';
  const { batches } = useBatches();
  const [loading, setLoading] = useState(true);
  const [isAddSessionModalOpen, setIsAddSessionModalOpen] = useState(false);
  
  const [activeStudents, setActiveStudents] = useState(0);
  const [totalSessionsThisWeek, setTotalSessionsThisWeek] = useState(0);
  const [totalDueThisMonth, setTotalDueThisMonth] = useState(0);
  const [studentsWithDues, setStudentsWithDues] = useState(0);
  const [sessionsLast8Weeks, setSessionsLast8Weeks] = useState([]);
  const [paymentStatusData, setPaymentStatusData] = useState([]);
  const [recentAdminSessions, setRecentAdminSessions] = useState([]);
  
  const [teacherSessionsThisWeek, setTeacherSessionsThisWeek] = useState(0);
  const [teacherSessionsThisMonth, setTeacherSessionsThisMonth] = useState(0);
  const [recentTeacherSessions, setRecentTeacherSessions] = useState([]);

  const handleAddSession = async (sessionData) => {
    try {
      await addDoc(collection(db, 'sessions'), {
        ...sessionData,
        teacherId: user.uid,
        teacherName: userProfile.name,
        createdAt: serverTimestamp(),
      });
      toast.success('Session logged successfully');
    } catch (error) {
      console.error(error);
      toast.error('Unable to log session. Please try again.');
    }
  };

  const currentWeekStart = getWeekStart(new Date());
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoading(true);
      try {
        if (isAdmin) {
          // Query 1: Active Students
          try {
            const studentsQ = query(collection(db, 'students'), where('isActive', '==', true));
            const studentsSnap = await getDocs(studentsQ);
            setActiveStudents(studentsSnap.size);
          } catch (error) {
            console.error('Failed to load students:', error);
            toast.error('Failed to load students');
          }

          // Query 2: Sessions This Week
          try {
            const sessionsWeekQ = query(collection(db, 'sessions'), where('weekStart', '==', currentWeekStart));
            const sessionsWeekSnap = await getDocs(sessionsWeekQ);
            setTotalSessionsThisWeek(sessionsWeekSnap.size);
          } catch (error) {
            console.error('Failed to load sessions this week:', error);
            toast.error('Failed to load sessions this week');
          }

          // Query 3: Payments - simplified query (year and month only)
          try {
            const paymentsQ = query(
              collection(db, 'payments'),
              where('year', '==', currentYear),
              where('month', '==', currentMonth)
            );
            const paymentsSnap = await getDocs(paymentsQ);
            
            let dueSum = 0;
            let dueCount = 0;
            let paidCount = 0;
            let partialCount = 0;
            let unpaidCount = 0;

            paymentsSnap.forEach(doc => {
              const data = doc.data();
              if (data.status !== 'paid') {
                dueSum += (Number(data.amountDue) - Number(data.amountPaid));
                dueCount++;
              }
              if (data.status === 'paid') paidCount++;
              if (data.status === 'partial') partialCount++;
              if (data.status === 'unpaid') unpaidCount++;
            });
            setTotalDueThisMonth(dueSum);
            setStudentsWithDues(dueCount);
            setPaymentStatusData([
              { name: 'Paid', value: paidCount, color: '#16A34A' },
              { name: 'Partial', value: partialCount, color: '#D97706' },
              { name: 'Unpaid', value: unpaidCount, color: '#DC2626' }
            ]);
          } catch (error) {
            console.error('Failed to load payments:', error);
            toast.error('Failed to load payments');
          }

          // Query 4: Sessions Last 8 Weeks
          try {
            const eightWeeksAgoStart = getWeekStart(subWeeks(new Date(), 7));
            const allSessionsRecentQ = query(
              collection(db, 'sessions'),
              where('weekStart', '>=', eightWeeksAgoStart)
            );
            const allSessionsRecentSnap = await getDocs(allSessionsRecentQ);
            
            const weeksMap = {};
            for (let i = 7; i >= 0; i--) {
              const d = subWeeks(new Date(), i);
              const wStart = getWeekStart(d);
              const label = format(new Date(wStart), 'MMM d');
              weeksMap[wStart] = { label, sessions: 0 };
            }
            
            allSessionsRecentSnap.forEach(doc => {
              const ws = doc.data().weekStart;
              if (weeksMap[ws]) {
                weeksMap[ws].sessions++;
              }
            });
            
            setSessionsLast8Weeks(Object.values(weeksMap));
          } catch (error) {
            console.error('Failed to load recent sessions:', error);
            toast.error('Failed to load recent sessions');
          }

          // Query 5: Recent Sessions
          try {
            const recentQ = query(collection(db, 'sessions'), orderBy('createdAt', 'desc'), limit(10));
            const recentSnap = await getDocs(recentQ);
            setRecentAdminSessions(recentSnap.docs.map(d => ({ id: d.id, ...d.data() })));
          } catch (error) {
            console.error('Failed to load recent activity:', error);
            toast.error('Failed to load recent activity');
          }
          
        } else {
          if (!user?.uid) return;
          
          // Query 1: Teacher Sessions This Week
          try {
            const teacherWeekQ = query(
              collection(db, 'sessions'),
              where('teacherId', '==', user.uid),
              where('weekStart', '==', currentWeekStart)
            );
            const teacherWeekSnap = await getDocs(teacherWeekQ);
            setTeacherSessionsThisWeek(teacherWeekSnap.size);
          } catch (error) {
            console.error('Failed to load teacher sessions this week:', error);
            toast.error('Failed to load sessions');
          }

          // Query 2: Teacher Sessions This Month
          try {
            const firstDayOfMonth = new Date(currentYear, currentMonth - 1, 1);
            const teacherMonthQ = query(
              collection(db, 'sessions'),
              where('teacherId', '==', user.uid),
              where('date', '>=', firstDayOfMonth)
            );
            const teacherMonthSnap = await getDocs(teacherMonthQ);
            
            const lastDayOfMonth = new Date(currentYear, currentMonth, 0, 23, 59, 59);
            let countMonth = 0;
            teacherMonthSnap.forEach(doc => {
              const sessionDate = doc.data().date.toDate();
              if (sessionDate <= lastDayOfMonth) countMonth++;
            });
            setTeacherSessionsThisMonth(countMonth);
          } catch (error) {
            console.error('Failed to load teacher sessions this month:', error);
            toast.error('Failed to load monthly sessions');
          }

          // Query 3: Teacher Recent Sessions
          try {
            const recentQ = query(
              collection(db, 'sessions'),
              where('teacherId', '==', user.uid),
              orderBy('createdAt', 'desc'),
              limit(10)
            );
            const recentSnap = await getDocs(recentQ);
            setRecentTeacherSessions(recentSnap.docs.map(d => ({ id: d.id, ...d.data() })));
          } catch (error) {
            console.error('Failed to load recent teacher sessions:', error);
            toast.error('Failed to load recent sessions');
          }
        }
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [isAdmin, user, currentWeekStart, currentMonth, currentYear]);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-64">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="page-header flex items-center gap-2">
            <Activity className="w-6 h-6 text-indigo-600" />
            {isAdmin ? 'Admin Dashboard' : 'Teacher Dashboard'}
          </h1>
          <p className="page-subheader">
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
        </div>
        {!isAdmin && (
          <button
            onClick={() => setIsAddSessionModalOpen(true)}
            className="btn-primary flex items-center"
          >
            <Plus className="w-4 h-4 mr-2" />
            Mark Session Taken
          </button>
        )}
      </div>

      {isAdmin ? (
        <div className="space-y-6">
          {/* Stat Cards */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard 
              title="Active Students" 
              value={activeStudents} 
              icon={Users} 
              iconColor="text-indigo-600" 
              bgColor="bg-indigo-100"
              borderColor="border-indigo-500"
            />
            <StatCard 
              title="Sessions This Week" 
              value={totalSessionsThisWeek} 
              icon={CalendarIcon} 
              iconColor="text-green-600" 
              bgColor="bg-green-100"
              borderColor="border-green-500"
            />
            <StatCard 
              title="Total Due This Month" 
              value={`₹${totalDueThisMonth.toLocaleString()}`} 
              icon={DollarSign} 
              iconColor="text-red-600" 
              bgColor="bg-red-100"
              borderColor="border-red-500"
            />
            <StatCard 
              title="Students With Dues" 
              value={studentsWithDues} 
              icon={AlertTriangle} 
              iconColor="text-yellow-600" 
              bgColor="bg-yellow-100"
              borderColor="border-yellow-500"
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="card p-6">
              <div className="flex items-center gap-2 mb-5">
                <TrendingUp className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-semibold text-gray-900">Sessions Last 8 Weeks</h3>
              </div>
              <div className="h-64 w-full">
                {sessionsLast8Weeks.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sessionsLast8Weeks} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} axisLine={false} tickLine={false} />
                      <RechartsTooltip
                        contentStyle={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '12px' }}
                      />
                      <Bar dataKey="sessions" fill="#4F46E5" radius={[4, 4, 0, 0]} name="Sessions" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400">
                    <CalendarIcon className="w-12 h-12 mb-2 opacity-30" />
                    <p className="text-sm">No session data available</p>
                  </div>
                )}
              </div>
            </div>
            
            <div className="card p-6">
              <div className="flex items-center gap-2 mb-5">
                <DollarSign className="w-5 h-5 text-green-600" />
                <h3 className="text-base font-semibold text-gray-900">Payment Status — {format(new Date(), 'MMMM yyyy')}</h3>
              </div>
              <div className="h-64 w-full">
                {paymentStatusData.reduce((acc, curr) => acc + curr.value, 0) > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={paymentStatusData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {paymentStatusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        contentStyle={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '12px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400">
                    <DollarSign className="w-12 h-12 mb-2 opacity-30" />
                    <p className="text-sm">No payment records this month</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="card overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
              <Activity className="w-5 h-5 text-gray-400" />
              <h3 className="text-base font-semibold text-gray-900">Recent Session Activity</h3>
            </div>
            <div className="divide-y divide-gray-50">
              {recentAdminSessions.length > 0 ? (
                recentAdminSessions.map((session, idx) => (
                  <div key={session.id} className={`px-6 py-4 flex justify-between items-center ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                    <div>
                      <p className="text-sm font-semibold text-indigo-600">{session.teacherName}</p>
                      <p className="text-sm text-gray-500 mt-0.5">
                        Logged a <span className="font-medium text-gray-700">{session.subject}</span> session for <span className="font-medium text-gray-700">{session.classId}</span>
                      </p>
                    </div>
                    <div className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded-md">
                      {session.date ? format(session.date.toDate(), 'MMM d') : ''}
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center">
                  <Activity className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                  <p className="text-sm text-gray-500">No recent session activity</p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        // Teacher View
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <StatCard 
              title="My Sessions This Week" 
              value={teacherSessionsThisWeek} 
              icon={CalendarIcon} 
              iconColor="text-indigo-600" 
              bgColor="bg-indigo-100"
              borderColor="border-indigo-500"
            />
            <StatCard 
              title="My Sessions This Month" 
              value={teacherSessionsThisMonth} 
              icon={TrendingUp} 
              iconColor="text-green-600" 
              bgColor="bg-green-100"
              borderColor="border-green-500"
            />
          </div>

          <div className="card p-6">
            <h3 className="text-base font-semibold text-gray-900 mb-4">
              Week Overview —{' '}
              <span className="text-indigo-600">{format(new Date(currentWeekStart), 'MMM d, yyyy')}</span>
            </h3>
            <div className="space-y-4">
              {batches.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-4">No batches configured. Add batches from the Batches page.</p>
              ) : (
                batches.map(b => (
                  <SessionWeekTracker key={b.id} className={b.name} weekStart={currentWeekStart} />
                ))
              )}
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-gray-400" />
              <h3 className="text-base font-semibold text-gray-900">My Recent Sessions</h3>
            </div>
            <div className="divide-y divide-gray-50">
              {recentTeacherSessions.length > 0 ? (
                recentTeacherSessions.map((session, idx) => (
                  <div key={session.id} className={`px-6 py-4 flex justify-between items-center ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{session.classId}</p>
                      <p className="text-sm text-gray-500 mt-0.5">{session.subject}</p>
                    </div>
                    <div className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded-md">
                      {session.date ? format(session.date.toDate(), 'MMM d') : ''}
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center">
                  <CalendarIcon className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                  <p className="text-sm text-gray-500">No recent sessions recorded</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isAddSessionModalOpen && (
        <AddSessionModal 
          isOpen={isAddSessionModalOpen} 
          onClose={() => setIsAddSessionModalOpen(false)} 
          onSubmit={handleAddSession}
        />
      )}
    </div>
  );
};

export default Dashboard;