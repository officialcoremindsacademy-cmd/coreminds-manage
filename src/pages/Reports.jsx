import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import useBatches from '../hooks/useBatches';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer
} from 'recharts';
import { format, subWeeks, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import getWeekStart from '../utils/getWeekStart';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';
import { BarChart3, TrendingUp, DollarSign, AlertTriangle } from 'lucide-react';

const BATCH_COLORS = ['#4F46E5','#10B981','#F59E0B','#EF4444','#8B5CF6','#06B6D4','#F97316','#EC4899'];

const chartTooltipStyle = {
  contentStyle: {
    background: '#fff',
    border: '1px solid #E5E7EB',
    borderRadius: '8px',
    fontSize: '12px',
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'
  }
};

const Reports = () => {
  const { batches } = useBatches();
  const [loading, setLoading] = useState(true);
  const [sessionsOverTimeData, setSessionsOverTimeData] = useState([]);
  const [teacherActivityData, setTeacherActivityData] = useState([]);
  const [revenueSummaryData, setRevenueSummaryData] = useState([]);
  const [studentsWithConsecutiveDues, setStudentsWithConsecutiveDues] = useState([]);

  useEffect(() => {
    const fetchReportsData = async () => {
      setLoading(true);
      try {
        // Sessions over 12 weeks
        const twelveWeeksAgoStart = getWeekStart(subWeeks(new Date(), 11));
        const sessionsSnap = await getDocs(
          query(collection(db, 'sessions'), where('weekStart', '>=', twelveWeeksAgoStart))
        );

        const batchNames = batches.map(b => b.name);
        const weeksMap = {};
        for (let i = 11; i >= 0; i--) {
          const wStart = getWeekStart(subWeeks(new Date(), i));
          const entry = { name: format(new Date(wStart), 'MMM d') };
          batchNames.forEach(n => { entry[n] = 0; });
          weeksMap[wStart] = entry;
        }

        const teacherCountMap = {};
        const currentMonthStart = startOfMonth(new Date());
        const currentMonthEnd = endOfMonth(new Date());

        sessionsSnap.forEach(doc => {
          const data = doc.data();
          if (weeksMap[data.weekStart] && data.classId) {
            weeksMap[data.weekStart][data.classId] = (weeksMap[data.weekStart][data.classId] || 0) + 1;
          }
          const sessionDate = data.date?.toDate();
          if (sessionDate && sessionDate >= currentMonthStart && sessionDate <= currentMonthEnd) {
            const tName = data.teacherName || 'Unknown';
            teacherCountMap[tName] = (teacherCountMap[tName] || 0) + 1;
          }
        });

        setSessionsOverTimeData(Object.values(weeksMap));
        setTeacherActivityData(Object.keys(teacherCountMap).map(name => ({ name, sessions: teacherCountMap[name] })));

        // Revenue last 6 months
        const revenueMap = {};
        for (let i = 5; i >= 0; i--) {
          const d = subMonths(new Date(), i);
          const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
          revenueMap[key] = { name: format(d, 'MMM yyyy'), expected: 0, collected: 0, sortKey: d.getTime() };
        }

        const paymentsSnap = await getDocs(collection(db, 'payments'));
        const duesCountByStudent = {};

        paymentsSnap.forEach(doc => {
          const data = doc.data();
          const key = `${data.year}-${data.month}`;
          if (revenueMap[key]) {
            revenueMap[key].expected += Number(data.amountDue) || 0;
            revenueMap[key].collected += Number(data.amountPaid) || 0;
          }
          if (data.status === 'unpaid' || data.status === 'partial') {
            if (!duesCountByStudent[data.studentId]) {
              duesCountByStudent[data.studentId] = { studentName: data.studentName, class: data.class, count: 0 };
            }
            duesCountByStudent[data.studentId].count += 1;
          }
        });

        setRevenueSummaryData(Object.values(revenueMap).sort((a, b) => a.sortKey - b.sortKey));

        // Students with 2+ dues months
        const duesList = Object.keys(duesCountByStudent)
          .map(id => ({ id, ...duesCountByStudent[id] }))
          .filter(s => s.count >= 2)
          .sort((a, b) => b.count - a.count);

        if (duesList.length > 0) {
          const stdSnap = await getDocs(collection(db, 'students'));
          const phoneMap = {};
          stdSnap.forEach(d => { phoneMap[d.id] = d.data().phone; });
          duesList.forEach(s => { s.phone = phoneMap[s.id] || 'N/A'; });
        }

        setStudentsWithConsecutiveDues(duesList);
      } catch (error) {
        console.error(error);
        toast.error('Failed to load reports data.');
      } finally {
        setLoading(false);
      }
    };

    fetchReportsData();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-64">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="page-header flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-indigo-600" />
          Reports & Analytics
        </h1>
        <p className="page-subheader">Comprehensive insights for Coreminds Academy</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Sessions Over Time */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-5">
            <TrendingUp className="w-5 h-5 text-indigo-500" />
            <h3 className="text-base font-semibold text-gray-900">Sessions Over Time (Last 12 Weeks)</h3>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sessionsOverTimeData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
                <RechartsTooltip {...chartTooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                {batches.map((b, i) => (
                  <Line
                    key={b.id}
                    type="monotone"
                    dataKey={b.name}
                    stroke={BATCH_COLORS[i % BATCH_COLORS.length]}
                    strokeWidth={2}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Teacher Activity */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-5">
            <BarChart3 className="w-5 h-5 text-green-500" />
            <h3 className="text-base font-semibold text-gray-900">Teacher Activity — {format(new Date(), 'MMMM yyyy')}</h3>
          </div>
          <div className="h-72">
            {teacherActivityData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={teacherActivityData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
                  <RechartsTooltip {...chartTooltipStyle} />
                  <Bar dataKey="sessions" fill="#4F46E5" radius={[4, 4, 0, 0]} name="Sessions Logged" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-gray-400">
                <BarChart3 className="w-12 h-12 mb-3 opacity-30" />
                <p className="text-sm">No sessions logged this month</p>
              </div>
            )}
          </div>
        </div>

        {/* Revenue Summary */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-5">
            <DollarSign className="w-5 h-5 text-blue-500" />
            <h3 className="text-base font-semibold text-gray-900">Revenue Summary (Last 6 Months)</h3>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueSummaryData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#9CA3AF' }} axisLine={false} tickLine={false} />
                <RechartsTooltip {...chartTooltipStyle} formatter={(v) => `₹${Number(v).toLocaleString()}`} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="expected" fill="#BFDBFE" radius={[4, 4, 0, 0]} name="Expected (₹)" />
                <Bar dataKey="collected" fill="#3B82F6" radius={[4, 4, 0, 0]} name="Collected (₹)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Students With Consecutive Dues */}
        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            <h3 className="text-base font-semibold text-gray-900">Students With Consecutive Dues (2+ Months)</h3>
          </div>
          {studentsWithConsecutiveDues.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="table-header">Student Name</th>
                    <th className="table-header">Class</th>
                    <th className="table-header hidden sm:table-cell">Phone</th>
                    <th className="table-header text-right">Months Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {studentsWithConsecutiveDues.map((student, idx) => (
                    <tr key={student.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-red-50/30'} hover:bg-red-50/50 transition-colors`}>
                      <td className="table-cell font-medium text-gray-900">{student.studentName}</td>
                      <td className="table-cell">
                        <span className="badge bg-indigo-100 text-indigo-700">{student.class}</span>
                      </td>
                      <td className="table-cell hidden sm:table-cell text-gray-500">{student.phone}</td>
                      <td className="table-cell text-right">
                        <span className="badge bg-red-100 text-red-700 font-bold">{student.count} months</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-sm font-semibold text-gray-900 mb-1">All clear!</h3>
              <p className="text-sm text-gray-500">No students have consecutive dues. Great job!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Reports;
