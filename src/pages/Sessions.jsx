import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, orderBy, deleteDoc, doc, where, serverTimestamp, addDoc } from 'firebase/firestore';
import { db } from '../firebase';
import useAuth from '../hooks/useAuth';
import useBatches from '../hooks/useBatches';
import LoadingSpinner from '../components/LoadingSpinner';
import AddSessionModal from '../components/AddSessionModal';
import getWeekStart from '../utils/getWeekStart';
import { Plus, Trash2, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { format, subDays, addDays } from 'date-fns';

const Sessions = () => {
  const { user, userProfile } = useAuth();
  const isAdmin = userProfile?.role === 'admin';
  const { batches } = useBatches();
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
      const q = query(collection(db, 'sessions'), where('weekStart', '==', weekStart), orderBy('date', 'desc'));
      const snapshot = await getDocs(q);
      setSessions(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.error(error);
      toast.error('Failed to fetch sessions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSessions(); }, [weekStart]);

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

  const handleAddSession = async (sessionData) => {
    try {
      await addDoc(collection(db, 'sessions'), {
        ...sessionData,
        teacherId: user.uid,
        teacherName: userProfile.name,
        createdAt: serverTimestamp(),
      });
      toast.success('Session logged successfully');
      fetchSessions();
    } catch (error) {
      console.error(error);
      toast.error('Unable to log session. Please try again.');
    }
  };

  const filteredSessions = sessions.filter(session => {
    if (classFilter !== 'All' && session.classId !== classFilter) return false;
    if (subjectFilter !== 'All' && session.subject !== subjectFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="page-header flex items-center gap-2">
            <Calendar className="w-6 h-6 text-indigo-600" />
            Sessions
          </h1>
          <p className="page-subheader">{filteredSessions.length} sessions this week</p>
        </div>
        <button onClick={() => setIsAddModalOpen(true)} className="btn-primary flex items-center">
          <Plus className="w-4 h-4 mr-2" /> Mark Session Taken
        </button>
      </div>

      <div className="card p-5">
        {/* Week Navigator + Filters */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-5">
          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
            <button onClick={() => setCurrentWeekDate(d => subDays(d, 7))} className="p-1 text-gray-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition-colors">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 px-2">
              <Calendar className="w-4 h-4 text-indigo-500" />
              <span className="font-semibold text-gray-900 text-sm min-w-[140px] text-center">
                Week of {format(new Date(weekStart), 'MMM d, yyyy')}
              </span>
            </div>
            <button onClick={() => setCurrentWeekDate(d => addDays(d, 7))} className="p-1 text-gray-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition-colors">
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <select className="input-field sm:w-40" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
              <option value="All">All Classes</option>
              {batches.map(b => <option key={b.id} value={b.name}>{b.name}</option>)}
            </select>
            <select className="input-field sm:w-40" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
              <option value="All">All Subjects</option>
              {['Mathematics','Science','English'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : filteredSessions.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-sm font-semibold text-gray-900 mb-1">No sessions found</h3>
            <p className="text-sm text-gray-500">No sessions recorded for this week with the selected filters.</p>
            <button onClick={() => setIsAddModalOpen(true)} className="btn-primary mt-4 inline-flex items-center">
              <Plus className="w-4 h-4 mr-2" /> Mark Session Taken
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="table-header">Date</th>
                    <th className="table-header">Class</th>
                    <th className="table-header">Teacher</th>
                    <th className="table-header">Subject</th>
                    <th className="table-header hidden md:table-cell">Notes</th>
                    {isAdmin && <th className="table-header text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredSessions.map((session, idx) => (
                    <tr key={session.id} className={`hover:bg-indigo-50/30 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/40'}`}>
                      <td className="table-cell text-gray-500">
                        {session.date ? format(session.date.toDate(), 'MMM d, yyyy') : '-'}
                      </td>
                      <td className="table-cell">
                        <span className="badge bg-indigo-100 text-indigo-700">{session.classId}</span>
                      </td>
                      <td className="table-cell font-medium text-gray-900">{session.teacherName}</td>
                      <td className="table-cell">
                        <span className="badge bg-green-100 text-green-700">{session.subject}</span>
                      </td>
                      <td className="table-cell hidden md:table-cell text-gray-500 max-w-xs truncate" title={session.notes}>
                        {session.notes || <span className="text-gray-300">—</span>}
                      </td>
                      {isAdmin && (
                        <td className="table-cell text-right">
                          <button
                            onClick={() => handleDelete(session.id)}
                            className="inline-flex items-center px-2.5 py-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete session"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 pt-4 border-t border-gray-100 text-sm text-gray-500 flex justify-between items-center">
              <span>Showing <span className="font-semibold text-gray-900">{filteredSessions.length}</span> sessions</span>
            </div>
          </>
        )}
      </div>

      <AddSessionModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} onSubmit={handleAddSession} />
    </div>
  );
};

export default Sessions;
