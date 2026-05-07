import React, { useState, useEffect } from 'react';
import { collection, addDoc, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';

const AddPaymentModal = ({ isOpen, onClose, student, paymentToEdit = null, onSuccess }) => {
  const [formData, setFormData] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    amountDue: '',
    amountPaid: 0,
    paidOn: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (paymentToEdit) {
      setFormData({
        month: paymentToEdit.month,
        year: paymentToEdit.year,
        amountDue: paymentToEdit.amountDue,
        amountPaid: paymentToEdit.amountPaid,
        paidOn: paymentToEdit.paidOn ? new Date(paymentToEdit.paidOn.toDate()).toISOString().split('T')[0] : ''
      });
    } else if (student) {
      setFormData(prev => ({ 
        ...prev, 
        amountDue: student.monthlyFee,
        month: new Date().getMonth() + 1,
        year: new Date().getFullYear(),
        amountPaid: 0,
        paidOn: ''
      }));
    }
  }, [paymentToEdit, student, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const amountDue = Number(formData.amountDue);
      const amountPaid = Number(formData.amountPaid);
      let status = 'unpaid';
      if (amountPaid >= amountDue) status = 'paid';
      else if (amountPaid > 0) status = 'partial';

      const paymentClass = paymentToEdit?.class || student?.class || '';

      const paymentData = {
        studentId: student?.id || '',
        studentName: student?.name || '',
        class: paymentClass,
        month: Number(formData.month),
        year: Number(formData.year),
        amountDue: amountDue || 0,
        amountPaid: amountPaid || 0,
        status,
        paidOn: formData.paidOn ? new Date(formData.paidOn) : null
      };

      if (paymentToEdit) {
        await updateDoc(doc(db, 'payments', paymentToEdit.id), paymentData);
        toast.success('Payment updated!');
      } else {
        paymentData.createdAt = serverTimestamp();
        await addDoc(collection(db, 'payments'), paymentData);
        toast.success('Payment recorded!');
      }
      if (onSuccess) onSuccess();
      onClose();
    } catch (error) {
      console.error(error);
      toast.error('Failed to save payment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="flex justify-between items-center p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            {paymentToEdit ? 'Edit Payment' : 'Record Payment'}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Month</label>
              <select
                required
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                value={formData.month}
                onChange={(e) => setFormData({ ...formData, month: e.target.value })}
              >
                {months.map((m, i) => (
                  <option key={m} value={i + 1}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Year</label>
              <input
                type="number"
                required
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                value={formData.year}
                onChange={(e) => setFormData({ ...formData, year: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Amount Due (₹)</label>
            <input
              type="number"
              min="0"
              required
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              value={formData.amountDue}
              onChange={(e) => setFormData({ ...formData, amountDue: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Amount Paid (₹)</label>
            <input
              type="number"
              min="0"
              required
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              value={formData.amountPaid}
              onChange={(e) => setFormData({ ...formData, amountPaid: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Paid On</label>
            <input
              type="date"
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              value={formData.paidOn}
              onChange={(e) => setFormData({ ...formData, paidOn: e.target.value })}
            />
          </div>
          <div className="pt-4 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddPaymentModal;