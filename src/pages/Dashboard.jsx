import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { Users, Calendar as CalendarIcon, DollarSign, AlertTriangle, Plus } from 'lucide-react';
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
  
  const [loading, setLoading] = useState(true);
  const [isAddSessionModalOpen, setIsAddSessionModalOpen] = useState(false);
  
  // Admin stats
  const [activeStudents, setActiveStudents] = useState(0);
  const [totalSessionsThisWeek, setTotalSessionsThisWeek] = useState(0);
  const [totalDueThisMonth, setTotalDueThisMonth] = useState(0);
  const [studentsWithDues, setStudentsWithDues] = useState(0);
  const [sessionsLast8Weeks, setSessionsLast8Weeks] = useState([]);
  const [paymentStatusData, setPaymentStatusData] = useState([]);
  const [recentAdminSessions, setRecentAdminSessions] = useState([]);
  
  // Teacher stats
  const [teacherSessionsThisWeek, setTeacherSessionsThisWeek] = useState(0);
  const [teacherSessionsThisMonth, setTeacherSessionsThisMonth] = useState(0);
  const [recentTeacherSessions, setRecentTeacherSessions] = useState([]);

  const currentWeekStart = getWeekStart(new Date());
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();
  const classesList = ["Class 6", "Class 7", "Class 8", "Class 9", "Class 10"];

  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoading(true);
      try {
        if (isAdmin) {
          // 1. Active Students
          const studentsQ = query(collection(db, 'students'), where('isActive', '==', true));
          const studentsSnap = await getDocs(studentsQ);
          setActiveStudents(studentsSnap.size);

          // 2. Sessions This Week
          const sessionsWeekQ = query(collection(db, 'sessions'), where('weekStart', '==', currentWeekStart));
          const sessionsWeekSnap = await getDocs(sessionsWeekQ);
          setTotalSessionsThisWeek(sessionsWeekSnap.size);

          // 3 & 4. Payment Stats
          const paymentsQ = query(
            collection(db, 'payments'),
            where('month', '==', currentMonth),
            where('year', '==', currentYear)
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

          // Bar Chart: Sessions last 8 weeks
          // We fetch all sessions for the last 8 weeks
          const eightWeeksAgoStart = getWeekStart(subWeeks(new Date(), 7));
          const allSessionsRecentQ = query(
            collection(db, 'sessions'),
            where('weekStart', '>=', eightWeeksAgoStart)
          );
          const allSessionsRecentSnap = await getDocs(allSessionsRecentQ);
          
          // Initialize map with last 8 weeks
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

          // Recent Activity Feed
          const recentQ = query(collection(db, 'sessions'), orderBy('createdAt', 'desc'), limit(10));
          const recentSnap = await getDocs(recentQ);
          setRecentAdminSessions(recentSnap.docs.map(d => ({ id: d.id, ...d.data() })));
          
        } else {
          // Teacher stats
          if (!user?.uid) return;
          
          // 1. My Sessions This Week
          const teacherWeekQ = query(
            collection(db, 'sessions'),
            where('teacherId', '==', user.uid),
            where('weekStart', '==', currentWeekStart)
          );
          const teacherWeekSnap = await getDocs(teacherWeekQ);
          setTeacherSessionsThisWeek(teacherWeekSnap.size);

          // 2. My Sessions This Month
          // Firestore doesn't have an easy way to query by month without month fields.
          // Since we store date as Timestamp, we can query >= firstDayOfMonth and <= lastDayOfMonth
          const firstDayOfMonth = new Date(currentYear, currentMonth - 1, 1);
          const teacherMonthQ = query(
            collection(db, 'sessions'),
            where('teacherId', '==', user.uid),
            where('date', '>=', firstDayOfMonth)
          );
          const teacherMonthSnap = await getDocs(teacherMonthQ);
          
          // Filter out ones that are past the end of the month
          const lastDayOfMonth = new Date(currentYear, currentMonth, 0, 23, 59, 59);
          let countMonth = 0;
          teacherMonthSnap.forEach(doc => {
             const sessionDate = doc.data().date.toDate();
             if (sessionDate <= lastDayOfMonth) {
               countMonth++;
             }
          });
          setTeacherSessionsThisMonth(countMonth);

          // Recent 10 sessions
          const recentQ = query(
            collection(db, 'sessions'),
            where('teacherId', '==', user.uid),
            orderBy('createdAt', 'desc'),
            limit(10)
          );
          const recentSnap = await getDocs(recentQ);
          setRecentTeacherSessions(recentSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        }
      } catch (error) {
        console.error(error);
        toast.error("Error loading dashboard data");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [isAdmin, user, currentWeekStart, currentMonth, currentYear]);

  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">
          {isAdmin ? 'Admin Dashboard' : 'Teacher Dashboard'}
        </h1>
        {!isAdmin && (
          <button
            onClick={() => setIsAddSessionModalOpen(true)}
            className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <Plus className="-ml-1 mr-2 h-5 w-5" />
            Mark Session Taken
          </button>
        )}
      </div>

      {isAdmin ? (
        // Admin View
        <div className="space-y-6">
          {/* Top Row Stats */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard 
              title="Active Students" 
              value={activeStudents} 
              icon={Users} 
              iconColor="text-indigo-600" 
              bgColor="bg-indigo-100" 
            />
            <StatCard 
              title="Sessions This Week" 
              value={totalSessionsThisWeek} 
              icon={CalendarIcon} 
              iconColor="text-green-600" 
              bgColor="bg-green-100" 
            />
            <StatCard 
              title="Total Due This Month" 
              value={`₹${totalDueThisMonth}`} 
              icon={DollarSign} 
              iconColor="text-red-600" 
              bgColor="bg-red-100" 
            />
            <StatCard 
              title="Students With Dues" 
              value={studentsWithDues} 
              icon={AlertTriangle} 
              iconColor="text-yellow-600" 
              bgColor="bg-yellow-100" 
            />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-200">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Sessions Last 8 Weeks</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sessionsLast8Weeks}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" />
                    <YAxis allowDecimals={false} />
                    <RechartsTooltip />
                    <Bar dataKey="sessions" fill="#4F46E5" radius={[4, 4, 0, 0]} name="Sessions" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            
            <div className="bg-white p-5 rounded-lg shadow-sm border border-gray-200">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Payment Status (Current Month)</h3>
              <div className="h-64 w-full">
                {paymentStatusData.reduce((acc, curr) => acc + curr.value, 0) > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={paymentStatusData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {paymentStatusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-gray-500">
                    No payment records this month
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-white shadow-sm rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Recent Activity</h3>
            </div>
            <div className="divide-y divide-gray-200">
              {recentAdminSessions.length > 0 ? (
                recentAdminSessions.map(session => (
                  <div key={session.id} className="p-5 flex justify-between items-center">
                    <div>
                      <p className="text-sm font-medium text-indigo-600">{session.teacherName}</p>
                      <p className="text-sm text-gray-500 mt-1">Logged a {session.subject} session for {session.classId}</p>
                    </div>
                    <div className="text-sm text-gray-500">
                      {session.date ? format(session.date.toDate(), 'MMM d, yyyy') : ''}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-5 text-center text-gray-500">No recent activity</div>
              )}
            </div>
          </div>
        </div>
      ) : (
        // Teacher View
        <div className="space-y-6">
          {/* Top Row Stats */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <StatCard 
              title="My Sessions This Week" 
              value={teacherSessionsThisWeek} 
              icon={CalendarIcon} 
              iconColor="text-indigo-600" 
              bgColor="bg-indigo-100" 
            />
            <StatCard 
              title="My Sessions This Month" 
              value={teacherSessionsThisMonth} 
              icon={CalendarIcon} 
              iconColor="text-green-600" 
              bgColor="bg-green-100" 
            />
          </div>

          {/* Week Overview For All Classes */}
          <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-5">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Week Overview ({format(new Date(currentWeekStart), 'MMM d, yyyy')})</h3>
            <div className="space-y-4">
              {classesList.map(cls => (
                <SessionWeekTracker key={cls} className={cls} weekStart={currentWeekStart} />
              ))}
            </div>
          </div>

          {/* Recent Sessions */}
          <div className="bg-white shadow-sm rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">My Recent Sessions</h3>
            </div>
            <div className="divide-y divide-gray-200">
              {recentTeacherSessions.length > 0 ? (
                recentTeacherSessions.map(session => (
                  <div key={session.id} className="p-5 flex justify-between items-center">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{session.classId}</p>
                      <p className="text-sm text-gray-500 mt-1">{session.subject}</p>
                    </div>
                    <div className="text-sm text-gray-500">
                      {session.date ? format(session.date.toDate(), 'MMM d, yyyy') : ''}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-5 text-center text-gray-500">No recent sessions</div>
              )}
            </div>
          </div>
        </div>
      )}

      {isAddSessionModalOpen && (
        <AddSessionModal 
          isOpen={isAddSessionModalOpen} 
          onClose={() => setIsAddSessionModalOpen(false)} 
          onSuccess={() => window.location.reload()} // For simplicity, reload to fetch fresh stats
        />
      )}
    </div>
  );
};

export default Dashboard;
