import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import useAuth from '../hooks/useAuth';
import useBatches from '../hooks/useBatches';
import LoadingSpinner from '../components/LoadingSpinner';
import AddStudentModal from '../components/AddStudentModal';
import { Link } from 'react-router-dom';
import { Search, Plus, Eye, Users, GraduationCap } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

const Students = () => {
  const { userProfile } = useAuth();
  const isAdmin = userProfile?.role === 'admin';
  const { batches } = useBatches();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'students'), orderBy('name'));
      const snapshot = await getDocs(q);
      setStudents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      console.error(error);
      toast.error('Failed to fetch students.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStudents(); }, []);

  const filteredStudents = students.filter(student => {
    if (!isAdmin && userProfile?.assignedClass && student.class !== userProfile.assignedClass) return false;
    if (searchQuery && !student.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (classFilter !== 'All' && student.class !== classFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="page-header flex items-center gap-2">
            <Users className="w-6 h-6 text-indigo-600" />
            Students
          </h1>
          <p className="page-subheader">{filteredStudents.length} students total</p>
        </div>
        {isAdmin && (
          <button onClick={() => setIsAddModalOpen(true)} className="btn-primary flex items-center">
            <Plus className="w-4 h-4 mr-2" /> Add Student
          </button>
        )}
      </div>

      <div className="card p-5">
        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input type="text" placeholder="Search students..." className="input-field pl-9" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          </div>
          {(isAdmin || !userProfile?.assignedClass) && (
            <select className="input-field sm:w-44" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
              <option value="All">All Classes</option>
              {batches.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
          )}
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : filteredStudents.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <GraduationCap className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-sm font-semibold text-gray-900 mb-1">No students found</h3>
            <p className="text-sm text-gray-500">{searchQuery ? 'Try a different search term.' : 'Add your first student to get started.'}</p>
            {isAdmin && !searchQuery && (
              <button onClick={() => setIsAddModalOpen(true)} className="btn-primary mt-4 inline-flex items-center">
                <Plus className="w-4 h-4 mr-2" /> Add Student
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="table-header">Student Name</th>
                  <th className="table-header">Class</th>
                  <th className="table-header hidden sm:table-cell">Joining Date</th>
                  <th className="table-header hidden md:table-cell">Monthly Fee</th>
                  <th className="table-header text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredStudents.map((student, idx) => (
                  <tr key={student.id} className={`hover:bg-indigo-50/30 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/40'}`}>
                    <td className="table-cell">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xs flex-shrink-0">
                          {student.name?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{student.name}</p>
                          {!student.isActive && <span className="badge bg-red-100 text-red-700">Inactive</span>}
                        </div>
                      </div>
                    </td>
                    <td className="table-cell"><span className="badge bg-indigo-100 text-indigo-700">{student.class}</span></td>
                    <td className="table-cell hidden sm:table-cell text-gray-500">{student.joiningDate ? format(student.joiningDate.toDate(), 'MMM d, yyyy') : '-'}</td>
                    <td className="table-cell hidden md:table-cell font-medium text-gray-900">₹{student.monthlyFee?.toLocaleString()}</td>
                    <td className="table-cell text-right">
                      <Link to={`/students/${student.id}`} className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-lg text-xs font-medium transition-colors">
                        <Eye className="w-3.5 h-3.5" /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AddStudentModal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} onStudentAdded={fetchStudents} />
    </div>
  );
};

export default Students;
