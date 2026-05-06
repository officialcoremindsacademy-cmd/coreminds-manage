import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, writeBatch, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Calendar, DollarSign, AlertCircle, RefreshCw, Edit2 } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import AddPaymentModal from '../components/AddPaymentModal';

const Payments = () => {
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [payments, setPayments] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);

  const months = [
    { value: 1, label: 'January' }, { value: 2, label: 'February' },
    { value: 3, label: 'March' }, { value: 4, label: 'April' },
    { value: 5, label: 'May' }, { value: 6, label: 'June' },
    { value: 7, label: 'July' }, { value: 8, label: 'August' },
    { value: 9, label: 'September' }, { value: 10, label: 'October' },
    { value: 11, label: 'November' }, { value: 12, label: 'December' }
  ];

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'payments'),
        where('month', '==', selectedMonth),
        where('year', '==', selectedYear)
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPayments(data);
    } catch (error) {
      console.error(error);
      toast.error('Failed to load payments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, [selectedMonth, selectedYear]);

  const handleGenerateRecords = async () => {
    setGenerating(true);
    try {
      const studentsQuery = query(collection(db, 'students'), where('isActive', '==', true));
      const studentsSnapshot = await getDocs(studentsQuery);
      
      const existingPaymentsQuery = query(
        collection(db, 'payments'),
        where('month', '==', selectedMonth),
        where('year', '==', selectedYear)
      );
      const existingPaymentsSnapshot = await getDocs(existingPaymentsQuery);
      const existingStudentIds = new Set(existingPaymentsSnapshot.docs.map(doc => doc.data().studentId));

      const batch = writeBatch(db);
      let newRecordsCount = 0;

      studentsSnapshot.forEach((studentDoc) => {
        if (!existingStudentIds.has(studentDoc.id)) {
          const studentData = studentDoc.data();
          const newPaymentRef = doc(collection(db, 'payments'));
          batch.set(newPaymentRef, {
            studentId: studentDoc.id,
            studentName: studentData.name,
            class: studentData.class,
            month: selectedMonth,
            year: selectedYear,
            amountDue: Number(studentData.monthlyFee) || 0,
            amountPaid: 0,
            status: 'unpaid',
            paidOn: null,
            createdAt: new Date()
          });
          newRecordsCount++;
        }
      });

      if (newRecordsCount > 0) {
        await batch.commit();
        toast.success(`Successfully generated ${newRecordsCount} payment records.`);
        fetchPayments();
      } else {
        toast.success('All records for this month already exist.');
      }
    } catch (error) {
      console.error(error);
      toast.error('Failed to generate records.');
    } finally {
      setGenerating(false);
    }
  };

  const openEditModal = (payment) => {
    setSelectedPayment(payment);
    setIsModalOpen(true);
  };

  const getRowColorClass = (status) => {
    switch (status) {
      case 'paid': return 'bg-green-50';
      case 'partial': return 'bg-yellow-50';
      case 'unpaid': return 'bg-red-50';
      default: return '';
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'paid': return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Paid</span>;
      case 'partial': return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Partial</span>;
      case 'unpaid': return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Unpaid</span>;
      default: return status;
    }
  };

  const summary = payments.reduce((acc, curr) => {
    acc.expected += Number(curr.amountDue);
    acc.collected += Number(curr.amountPaid);
    acc.outstanding += Math.max(0, Number(curr.amountDue) - Number(curr.amountPaid));
    return acc;
  }, { expected: 0, collected: 0, outstanding: 0 });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
        
        <div className="flex items-center gap-2">
          <select 
            value={selectedMonth} 
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
          >
            {months.map(m => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
          <input 
            type="number" 
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 w-24"
          />
          <button
            onClick={handleGenerateRecords}
            disabled={generating}
            className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
          >
            {generating ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            Generate Records
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="bg-white overflow-hidden shadow-sm rounded-lg border border-gray-200">
          <div className="p-5 flex items-center">
            <div className="flex-shrink-0 bg-indigo-100 rounded-md p-3">
              <Calendar className="h-6 w-6 text-indigo-600" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Total Expected</dt>
                <dd className="text-lg font-semibold text-gray-900">₹{summary.expected}</dd>
              </dl>
            </div>
          </div>
        </div>
        <div className="bg-white overflow-hidden shadow-sm rounded-lg border border-gray-200">
          <div className="p-5 flex items-center">
            <div className="flex-shrink-0 bg-green-100 rounded-md p-3">
              <DollarSign className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Total Collected</dt>
                <dd className="text-lg font-semibold text-gray-900">₹{summary.collected}</dd>
              </dl>
            </div>
          </div>
        </div>
        <div className="bg-white overflow-hidden shadow-sm rounded-lg border border-gray-200">
          <div className="p-5 flex items-center">
            <div className="flex-shrink-0 bg-red-100 rounded-md p-3">
              <AlertCircle className="h-6 w-6 text-red-600" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Outstanding</dt>
                <dd className="text-lg font-semibold text-gray-900">₹{summary.outstanding}</dd>
              </dl>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white shadow-sm rounded-lg border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-10"><LoadingSpinner /></div>
        ) : payments.length === 0 ? (
          <div className="text-center py-12">
            <DollarSign className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No payment records</h3>
            <p className="mt-1 text-sm text-gray-500">
              Click 'Generate Records' to create payment records for active students this month.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student Name</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Class</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount Due</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount Paid</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Paid On</th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {payments.map((payment) => (
                  <tr key={payment.id} className={getRowColorClass(payment.status)}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{payment.studentName}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{payment.class}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">₹{payment.amountDue}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">₹{payment.amountPaid}</td>
                    <td className="px-6 py-4 whitespace-nowrap">{getStatusBadge(payment.status)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {payment.paidOn ? new Date(payment.paidOn.seconds * 1000).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button
                        onClick={() => openEditModal(payment)}
                        className="text-indigo-600 hover:text-indigo-900 p-1"
                        title="Edit Payment"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isModalOpen && selectedPayment && (
        <AddPaymentModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedPayment(null);
          }}
          onSuccess={fetchPayments}
          student={{ id: selectedPayment.studentId, name: selectedPayment.studentName }}
          initialData={selectedPayment}
        />
      )}
    </div>
  );
};

export default Payments;
