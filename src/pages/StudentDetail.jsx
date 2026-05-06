import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, getDoc, updateDoc, collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import useAuth from '../hooks/useAuth';
import LoadingSpinner from '../components/LoadingSpinner';
import AddPaymentModal from '../components/AddPaymentModal';
import { getStatusColor } from '../utils/getStatusColor';
import { ArrowLeft, Edit2, Plus, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

const StudentDetail = () => {
  const { id } = useParams();
  const { userProfile } = useAuth();
  const isAdmin = userProfile?.role === 'admin';
  
  const [student, setStudent] = useState(null);
  const [payments, setPayments] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentToEdit, setPaymentToEdit] = useState(null);

  const fetchStudentData = async () => {
    setLoading(true);
    try {
      const studentDoc = await getDoc(doc(db, 'students', id));
      if (studentDoc.exists()) {
        const data = { id: studentDoc.id, ...studentDoc.data() };
        setStudent(data);
        
        // Fetch Payments
        const pQuery = query(collection(db, 'payments'), where('studentId', '==', id), orderBy('year', 'desc'), orderBy('month', 'desc'));
        const pSnapshot = await getDocs(pQuery);
        setPayments(pSnapshot.docs.map(d => ({ id: d.id, ...d.data() })));

        // Fetch Sessions for this student's class
        const sQuery = query(collection(db, 'sessions'), where('classId', '==', data.class), orderBy('createdAt', 'desc'));
        const sSnapshot = await getDocs(sQuery);
        setSessions(sSnapshot.docs.map(d => ({ id: d.id, ...d.data() })));
      } else {
        toast.error('Student not found');
      }
    } catch (error) {
      console.error(error);
      toast.error('Failed to load student details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudentData();
  }, [id]);

  const toggleActiveStatus = async () => {
    try {
      await updateDoc(doc(db, 'students', id), { isActive: !student.isActive });
      setStudent({ ...student, isActive: !student.isActive });
      toast.success(`Student marked as ${!student.isActive ? 'Active' : 'Inactive'}`);
    } catch (error) {
      console.error(error);
      toast.error('Failed to update status');
    }
  };

  if (loading) return <LoadingSpinner fullScreen />;
  if (!student) return <div className="p-8 text-center">Student not found.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <Link to="/students" className="p-2 text-gray-400 hover:text-gray-600 bg-white rounded-full shadow-sm border border-gray-200">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">Student Profile</h1>
      </div>

      <div className="card p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{student.name}</h2>
            <div className="flex items-center mt-2 space-x-3">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                {student.class}
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${student.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                {student.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
          {isAdmin && (
            <button
              onClick={toggleActiveStatus}
              className="px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
            >
              Mark as {student.isActive ? 'Inactive' : 'Active'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-sm font-medium text-gray-500">Guardian Name</p>
            <p className="mt-1 text-sm text-gray-900">{student.guardianName || '-'}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Phone</p>
            <p className="mt-1 text-sm text-gray-900">{student.phone || '-'}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Joining Date</p>
            <p className="mt-1 text-sm text-gray-900">{student.joiningDate ? format(student.joiningDate.toDate(), 'MMMM d, yyyy') : '-'}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Monthly Fee</p>
            <p className="mt-1 text-sm text-gray-900">₹{student.monthlyFee}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment History */}
        <div className="card flex flex-col">
          <div className="p-4 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-lg font-semibold text-gray-900">Payment History</h3>
            {isAdmin && (
              <button
                onClick={() => { setPaymentToEdit(null); setIsPaymentModalOpen(true); }}
                className="inline-flex items-center p-1.5 border border-transparent rounded-full shadow-sm text-white bg-indigo-600 hover:bg-indigo-700"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="flex-1 overflow-auto max-h-96">
            {payments.length === 0 ? (
              <div className="p-4 text-center text-sm text-gray-500">No payment records found.</div>
            ) : (
              <ul className="divide-y divide-gray-200">
                {payments.map(payment => (
                  <li key={payment.id} className="p-4 flex items-center justify-between hover:bg-gray-50">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{payment.month}/{payment.year}</p>
                      <p className="text-xs text-gray-500 mt-1">Paid: ₹{payment.amountPaid} / ₹{payment.amountDue}</p>
                      {payment.paidOn && <p className="text-xs text-gray-400 mt-0.5">On {format(payment.paidOn.toDate(), 'MMM d, yyyy')}</p>}
                    </div>
                    <div className="flex items-center space-x-3">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(payment.status)}`}>
                        {payment.status}
                      </span>
                      {isAdmin && (
                        <button onClick={() => { setPaymentToEdit(payment); setIsPaymentModalOpen(true); }} className="text-gray-400 hover:text-indigo-600">
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Class Sessions */}
        <div className="card flex flex-col">
          <div className="p-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Class Sessions ({student.class})</h3>
          </div>
          <div className="flex-1 overflow-auto max-h-96">
            {sessions.length === 0 ? (
              <div className="p-4 text-center text-sm text-gray-500">No sessions recorded for this class yet.</div>
            ) : (
              <ul className="divide-y divide-gray-200">
                {sessions.map(session => (
                  <li key={session.id} className="p-4 hover:bg-gray-50">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-gray-900">{session.subject}</p>
                      <p className="text-sm text-gray-500">{session.date ? format(session.date.toDate(), 'MMM d, yyyy') : '-'}</p>
                    </div>
                    <div className="mt-1 flex items-center text-xs text-gray-500">
                      <Calendar className="flex-shrink-0 mr-1.5 h-3 w-3 text-gray-400" />
                      <span>Teacher: {session.teacherName}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <AddPaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        student={student}
        paymentToEdit={paymentToEdit}
        onPaymentSaved={fetchStudentData}
      />
    </div>
  );
};

export default StudentDetail;
