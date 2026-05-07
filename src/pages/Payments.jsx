import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, writeBatch, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import { Calendar, DollarSign, AlertCircle, RefreshCw, Edit2, CreditCard } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import AddPaymentModal from '../components/AddPaymentModal';
import useBatches from '../hooks/useBatches';

const months = [
  { value: 1, label: 'January' }, { value: 2, label: 'February' },
  { value: 3, label: 'March' }, { value: 4, label: 'April' },
  { value: 5, label: 'May' }, { value: 6, label: 'June' },
  { value: 7, label: 'July' }, { value: 8, label: 'August' },
  { value: 9, label: 'September' }, { value: 10, label: 'October' },
  { value: 11, label: 'November' }, { value: 12, label: 'December' }
];

const StatusBadge = ({ status }) => {
  const styles = {
    paid: 'bg-green-100 text-green-700 border border-green-200',
    partial: 'bg-yellow-100 text-yellow-700 border border-yellow-200',
    unpaid: 'bg-red-100 text-red-700 border border-red-200',
  };
  return (
    <span className={`badge ${styles[status] || 'bg-gray-100 text-gray-600'}`}>
      {status === 'paid' && '✓ '}
      {status === 'partial' && '◑ '}
      {status === 'unpaid' && '✗ '}
      {status?.charAt(0).toUpperCase() + status?.slice(1)}
    </span>
  );
};

const Payments = () => {
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [payments, setPayments] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedBatch, setSelectedBatch] = useState('All Batches');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const { batches } = useBatches();

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'payments'),
        where('month', '==', selectedMonth),
        where('year', '==', selectedYear)
      );
      const snapshot = await getDocs(q);
      setPayments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (error) {
      console.error(error);
      toast.error('Failed to load payments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPayments(); }, [selectedMonth, selectedYear]);

  const handleGenerateRecords = async () => {
    setGenerating(true);
    try {
      const studentsSnapshot = await getDocs(query(collection(db, 'students'), where('isActive', '==', true)));
      const existingSnap = await getDocs(query(
        collection(db, 'payments'),
        where('month', '==', selectedMonth),
        where('year', '==', selectedYear)
      ));
      const existingIds = new Set(existingSnap.docs.map(doc => doc.data().studentId));
      const batch = writeBatch(db);
      let count = 0;

      studentsSnapshot.forEach((studentDoc) => {
        if (!existingIds.has(studentDoc.id)) {
          const data = studentDoc.data();
          const studentClass = data.class || data.batch || data.batchName || '';
          const ref = doc(collection(db, 'payments'));
          batch.set(ref, {
            studentId: studentDoc.id,
            studentName: data.name || '',
            class: studentClass,
            month: selectedMonth,
            year: selectedYear,
            amountDue: Number(data.monthlyFee) || 0,
            amountPaid: 0,
            status: 'unpaid',
            paidOn: null,
            createdAt: new Date()
          });
          count++;
        }
      });

      if (count > 0) {
        await batch.commit();
        toast.success(`Generated ${count} payment records.`);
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

  const filteredPayments = selectedBatch === 'All Batches'
    ? payments
    : payments.filter(p => p.class === selectedBatch);

  const getRowBg = (status) => {
    if (status === 'paid') return 'bg-green-50/40';
    if (status === 'partial') return 'bg-yellow-50/40';
    if (status === 'unpaid') return 'bg-red-50/30';
    return 'bg-white';
  };

  const summary = filteredPayments.reduce(
    (acc, p) => {
      acc.expected += Number(p.amountDue);
      acc.collected += Number(p.amountPaid);
      acc.outstanding += Math.max(0, Number(p.amountDue) - Number(p.amountPaid));
      return acc;
    },
    { expected: 0, collected: 0, outstanding: 0 }
  );

  const selectedMonthLabel = months.find(m => m.value === selectedMonth)?.label;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="page-header flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-indigo-600" />
            Payments
          </h1>
          <p className="page-subheader">{selectedMonthLabel} {selectedYear} — {filteredPayments.length} records {selectedBatch !== 'All Batches' && `(${selectedBatch})`}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="input-field w-auto"
          >
            {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
          <input
            type="number"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="input-field w-24"
          />
          <select
            value={selectedBatch}
            onChange={(e) => setSelectedBatch(e.target.value)}
            className="input-field w-auto"
          >
            <option value="All Batches">All Batches</option>
            {batches.map(b => <option key={b.id} value={b.name}>{b.name}</option>)}
          </select>
          <button
            onClick={handleGenerateRecords}
            disabled={generating}
            className="btn-primary flex items-center disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Generating...' : 'Generate Records'}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="card p-5 flex items-center gap-4 border-l-4 border-indigo-500">
          <div className="bg-indigo-100 rounded-xl p-3 flex-shrink-0">
            <Calendar className="h-6 w-6 text-indigo-600" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Total Expected</p>
            <p className="text-2xl font-bold text-gray-900">₹{summary.expected.toLocaleString()}</p>
          </div>
        </div>
        <div className="card p-5 flex items-center gap-4 border-l-4 border-green-500">
          <div className="bg-green-100 rounded-xl p-3 flex-shrink-0">
            <DollarSign className="h-6 w-6 text-green-600" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Total Collected</p>
            <p className="text-2xl font-bold text-gray-900">₹{summary.collected.toLocaleString()}</p>
          </div>
        </div>
        <div className="card p-5 flex items-center gap-4 border-l-4 border-red-500">
          <div className="bg-red-100 rounded-xl p-3 flex-shrink-0">
            <AlertCircle className="h-6 w-6 text-red-600" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Outstanding</p>
            <p className="text-2xl font-bold text-gray-900">₹{summary.outstanding.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-10"><LoadingSpinner /></div>
        ) : payments.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <DollarSign className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-sm font-semibold text-gray-900 mb-1">No payment records</h3>
            <p className="text-sm text-gray-500 mb-4">Click 'Generate Records' to create payment records for active students.</p>
            <button onClick={handleGenerateRecords} disabled={generating} className="btn-primary inline-flex items-center disabled:opacity-60">
              <RefreshCw className={`h-4 w-4 mr-2 ${generating ? 'animate-spin' : ''}`} />
              Generate Records
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="table-header">Student</th>
                  <th className="table-header">Class</th>
                  <th className="table-header">Amount Due</th>
                  <th className="table-header">Amount Paid</th>
                  <th className="table-header">Status</th>
                  <th className="table-header hidden sm:table-cell">Paid On</th>
                  <th className="table-header text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredPayments.map((payment) => (
                  <tr key={payment.id} className={`${getRowBg(payment.status)} hover:brightness-95 transition-all`}>
                    <td className="table-cell font-medium text-gray-900">{payment.studentName}</td>
                    <td className="table-cell">
                      <span className="badge bg-indigo-100 text-indigo-700">{payment.class}</span>
                    </td>
                    <td className="table-cell text-gray-900 font-medium">₹{Number(payment.amountDue).toLocaleString()}</td>
                    <td className="table-cell text-gray-900 font-medium">₹{Number(payment.amountPaid).toLocaleString()}</td>
                    <td className="table-cell"><StatusBadge status={payment.status} /></td>
                    <td className="table-cell hidden sm:table-cell text-gray-500">
                      {payment.paidOn ? new Date(payment.paidOn.seconds * 1000).toLocaleDateString('en-IN') : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="table-cell text-right">
                      <button
                        onClick={() => { setSelectedPayment(payment); setIsModalOpen(true); }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-lg text-xs font-medium transition-colors"
                        title="Edit Payment"
                      >
                        <Edit2 className="h-3.5 w-3.5" /> Edit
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
          onClose={() => { setIsModalOpen(false); setSelectedPayment(null); }}
          onSuccess={fetchPayments}
          student={{ id: selectedPayment.studentId, name: selectedPayment.studentName, class: selectedPayment.class }}
          paymentToEdit={selectedPayment}
        />
      )}
    </div>
  );
};

export default Payments;
