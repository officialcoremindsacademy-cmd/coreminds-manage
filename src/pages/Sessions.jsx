import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, orderBy, deleteDoc, doc, where } from 'firebase/firestore';
import { db } from '../firebase';
import useAuth from '../hooks/useAuth';
import LoadingSpinner from '../components/LoadingSpinner';
import AddSessionModal from '../components/AddSessionModal';
import getWeekStart from '../utils/getWeekStart';
import { Plus, Trash2, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { format, subDays, addDays } from 'date-fns';

const Sessions = () => {
  const { userProfile } = useAuth();
  const isAdmin = userProfile?.role === 'admin';
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [currentWeekDate, setCurrentWeekDate] = useState(new Date());
  const weekStart = getWeekStart(currentWeekDate);
  
  const [classFilter, setClassFilter] = useState('All');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const fetchSessions = async () => {
    setLoading(true);
    try {
      let q = query(
        collection(db, 'sessions'),
        where('weekStart', '==', weekStart),
        orderBy('date', 'desc')
      );
      const snapshot = await getDocs(q);
      setSessions(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.error(error);
      toast.error('Failed to fetch sessions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [weekStart]);

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this session?')) {
      try {
        await deleteDoc(doc(db, 'sessions', id));
        toast.success('Session deleted');
        fetchSessions();
      } catch (error) {
        console.error(error);
        toast.error('Failed to delete session');
      }
    }
  };

  const filteredSessions = sessions.filter(session => {
    if (classFilter !== 'All' && session.classId !== classFilter) return false;
    if (subjectFilter !== 'All' && session.subject !== subjectFilter) return false;
    return true;
  });

  const nextWeek = () => setCurrentWeekDate(d => addDays(d, 7));
  const prevWeek = () => setCurrentWeekDate(d => subDays(d, 7));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Sessions</h1>
        <button
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 font-medium text-sm transition-colors"
        >
          <Plus className="w-4 h-4 mr-2" />
          Mark Session Taken
        </button>
      </div>

      <div className="card p-4">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6">
          <div className="flex items-center space-x-4 bg-gray-50 rounded-lg p-2 border border-gray-200">
            <button onClick={prevWeek} className="p-1 text-gray-500 hover:text-indigo-600 rounded-md hover:bg-indigo-50">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="font-medium text-gray-900 min-w-[140px] text-center">
              Week of {format(new Date(weekStart), 'MMM d, yyyy')}
            </span>
            <button onClick={nextWeek} className="p-1 text-gray-500 hover:text-indigo-600 rounded-md hover:bg-indigo-50">
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <select
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
            >
              <option value="All">All Classes</option>
              {['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
            >
              <option value="All">All Subjects</option>
              {['Mathematics', 'Science', 'English'].map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : filteredSessions.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Calendar className="w-12 h-12 mx-auto mb-3 text-gray-400" />
            <p>No sessions recorded for this week with selected filters.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Class</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Teacher</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Subject</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Notes</th>
                    {isAdmin && <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredSessions.map((session) => (
                    <tr key={session.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {session.date ? format(session.date.toDate(), 'MMM d, yyyy') : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-indigo-600">{session.classId}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{session.teacherName}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{session.subject}</td>
                      <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate" title={session.notes}>{session.notes || '-'}</td>
                      {isAdmin && (
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <button onClick={() => handleDelete(session.id)} className="text-red-600 hover:text-red-900">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 pt-4 border-t border-gray-200 text-sm text-gray-500 text-right">
              Total sessions shown: <span className="font-semibold text-gray-900">{filteredSessions.length}</span>
            </div>
          </>
        )}
      </div>

      <AddSessionModal 
        isOpen={isAddModalOpen} 
        onClose={() => setIsAddModalOpen(false)} 
        onSessionAdded={fetchSessions} 
      />
    </div>
  );
};

export default Sessions;
