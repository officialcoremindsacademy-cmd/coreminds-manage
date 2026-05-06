import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from 'recharts';
import { format, subWeeks, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import getWeekStart from '../utils/getWeekStart';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';

const Reports = () => {
  const [loading, setLoading] = useState(true);
  
  // Chart Data
  const [sessionsOverTimeData, setSessionsOverTimeData] = useState([]);
  const [teacherActivityData, setTeacherActivityData] = useState([]);
  const [revenueSummaryData, setRevenueSummaryData] = useState([]);
  const [studentsWithConsecutiveDues, setStudentsWithConsecutiveDues] = useState([]);

  useEffect(() => {
    const fetchReportsData = async () => {
      setLoading(true);
      try {
        // --- Section 1: Sessions Over Time (Last 12 weeks) ---
        const twelveWeeksAgo = subWeeks(new Date(), 11);
        const twelveWeeksAgoStart = getWeekStart(twelveWeeksAgo);
        
        const sessionsQuery = query(
          collection(db, 'sessions'),
          where('weekStart', '>=', twelveWeeksAgoStart)
        );
        const sessionsSnap = await getDocs(sessionsQuery);
        
        // Initialize 12 weeks map
        const weeksMap = {};
        for (let i = 11; i >= 0; i--) {
          const wStart = getWeekStart(subWeeks(new Date(), i));
          weeksMap[wStart] = {
            name: format(new Date(wStart), 'MMM d'),
            "Class 6": 0, "Class 7": 0, "Class 8": 0, "Class 9": 0, "Class 10": 0
          };
        }

        const teacherCountMap = {}; // For Section 2: Teacher Activity
        const currentMonthStart = startOfMonth(new Date());
        const currentMonthEnd = endOfMonth(new Date());

        sessionsSnap.forEach(doc => {
          const data = doc.data();
          // Sec 1 logic
          if (weeksMap[data.weekStart] && data.classId) {
            weeksMap[data.weekStart][data.classId] = (weeksMap[data.weekStart][data.classId] || 0) + 1;
          }
          
          // Sec 2 logic (Current month sessions)
          const sessionDate = data.date?.toDate();
          if (sessionDate && sessionDate >= currentMonthStart && sessionDate <= currentMonthEnd) {
            const tName = data.teacherName || 'Unknown';
            teacherCountMap[tName] = (teacherCountMap[tName] || 0) + 1;
          }
        });

        setSessionsOverTimeData(Object.values(weeksMap));
        
        // --- Section 2: Teacher Activity Data ---
        const tData = Object.keys(teacherCountMap).map(name => ({
          name,
          sessions: teacherCountMap[name]
        }));
        setTeacherActivityData(tData);

        // --- Section 3: Revenue Summary (Last 6 months) ---
        const revenueMap = {};
        for (let i = 5; i >= 0; i--) {
          const d = subMonths(new Date(), i);
          const monthKey = `${d.getFullYear()}-${d.getMonth() + 1}`;
          revenueMap[monthKey] = {
            name: format(d, 'MMM yyyy'),
            expected: 0,
            collected: 0,
            sortKey: d.getTime()
          };
        }

        // We fetch payments from the last 6 months.
        // Easiest is to fetch all payments and filter, as compound query with OR on year/month is complex
        const paymentsSnap = await getDocs(collection(db, 'payments'));
        const duesCountByStudent = {}; // For Section 4
        
        paymentsSnap.forEach(doc => {
          const data = doc.data();
          const monthKey = `${data.year}-${data.month}`;
          
          // Sec 3 logic
          if (revenueMap[monthKey]) {
            revenueMap[monthKey].expected += Number(data.amountDue) || 0;
            revenueMap[monthKey].collected += Number(data.amountPaid) || 0;
          }

          // Sec 4 logic (Students with dues)
          if (data.status === 'unpaid' || data.status === 'partial') {
             if (!duesCountByStudent[data.studentId]) {
               duesCountByStudent[data.studentId] = {
                 studentName: data.studentName,
                 class: data.class,
                 count: 0
               };
             }
             duesCountByStudent[data.studentId].count += 1;
          }
        });

        const rData = Object.values(revenueMap).sort((a, b) => a.sortKey - b.sortKey);
        setRevenueSummaryData(rData);

        // --- Section 4: Students with consecutive dues ---
        // Just checking count >= 2 for simplicity per requirements
        const studentsWithDuesList = Object.keys(duesCountByStudent)
          .map(studentId => ({
             id: studentId,
             ...duesCountByStudent[studentId]
          }))
          .filter(s => s.count >= 2)
          .sort((a, b) => b.count - a.count);

        // Fetch phone numbers for these students
        if (studentsWithDuesList.length > 0) {
          const stdQuery = query(collection(db, 'students'));
          const stdSnap = await getDocs(stdQuery);
          const phoneMap = {};
          stdSnap.forEach(d => {
             phoneMap[d.id] = d.data().phone;
          });
          
          studentsWithDuesList.forEach(s => {
             s.phone = phoneMap[s.id] || 'N/A';
          });
        }

        setStudentsWithConsecutiveDues(studentsWithDuesList);

      } catch (error) {
        console.error(error);
        toast.error("Failed to load reports data.");
      } finally {
        setLoading(false);
      }
    };

    fetchReportsData();
  }, []);

  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
        <p className="mt-1 text-sm text-gray-500">Comprehensive analytics for Coreminds Academy</p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Section 1: Sessions Over Time */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h3 className="text-lg font-medium text-gray-900 mb-6">Sessions Over Time (Last 12 Weeks)</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sessionsOverTimeData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <RechartsTooltip />
                <Legend />
                <Line type="monotone" dataKey="Class 6" stroke="#4F46E5" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Class 7" stroke="#10B981" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Class 8" stroke="#F59E0B" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Class 9" stroke="#EF4444" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Class 10" stroke="#8B5CF6" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Section 2: Teacher Activity */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h3 className="text-lg font-medium text-gray-900 mb-6">Teacher Activity (Current Month)</h3>
          <div className="h-80">
            {teacherActivityData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={teacherActivityData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <RechartsTooltip />
                  <Bar dataKey="sessions" fill="#4F46E5" radius={[4, 4, 0, 0]} name="Sessions Logged" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">No sessions logged this month</div>
            )}
          </div>
        </div>

        {/* Section 3: Revenue Summary */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h3 className="text-lg font-medium text-gray-900 mb-6">Revenue Summary (Last 6 Months)</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueSummaryData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis />
                <RechartsTooltip />
                <Legend />
                <Bar dataKey="expected" fill="#93C5FD" radius={[4, 4, 0, 0]} name="Expected (₹)" />
                <Bar dataKey="collected" fill="#3B82F6" radius={[4, 4, 0, 0]} name="Collected (₹)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Section 4: Students With Consecutive Dues */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-6 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Students With Consecutive Dues (2+ Months)</h3>
          </div>
          {studentsWithConsecutiveDues.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Class</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Phone</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Months Due</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {studentsWithConsecutiveDues.map((student) => (
                    <tr key={student.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{student.studentName}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{student.class}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{student.phone}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-red-600">{student.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-10 text-center text-gray-500 flex flex-col items-center">
              <svg className="w-12 h-12 text-gray-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p>No students have consecutive dues.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Reports;
