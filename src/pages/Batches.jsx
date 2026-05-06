import React, { useState, useEffect } from 'react';
import {
  collection, query, getDocs, addDoc, deleteDoc,
  doc, serverTimestamp, orderBy
} from 'firebase/firestore';
import { db } from '../firebase';
import useAuth from '../hooks/useAuth';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';
import { Plus, Trash2, Layers, X, ToggleLeft, ToggleRight } from 'lucide-react';
import { format } from 'date-fns';

const Batches = () => {
  const { userProfile } = useAuth();
  const isAdmin = userProfile?.role === 'admin';

  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newBatchName, setNewBatchName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchBatches = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'batches'), orderBy('createdAt', 'asc'));
      const snapshot = await getDocs(q);
      setBatches(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.error(error);
      toast.error('Failed to fetch batches.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBatches(); }, []);

  const handleAddBatch = async (e) => {
    e.preventDefault();
    const trimmed = newBatchName.trim();
    if (!trimmed) {
      toast.error('Batch name cannot be empty.');
      return;
    }
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'batches'), {
        name: trimmed,
        isActive: true,
        createdAt: serverTimestamp(),
      });
      toast.success(`Batch "${trimmed}" added!`);
      setNewBatchName('');
      setIsModalOpen(false);
      fetchBatches();
    } catch (error) {
      console.error(error);
      toast.error('Failed to add batch.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete batch "${name}"? This cannot be undone.`)) return;
    try {
      await deleteDoc(doc(db, 'batches', id));
      toast.success(`Batch "${name}" deleted.`);
      fetchBatches();
    } catch (error) {
      console.error(error);
      toast.error('Failed to delete batch.');
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-64 text-gray-400">
        <Layers className="w-12 h-12 mb-3 opacity-30" />
        <p className="text-sm">Admin access required.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="page-header flex items-center gap-2">
            <Layers className="w-6 h-6 text-indigo-600" />
            Batches
          </h1>
          <p className="page-subheader">
            {batches.filter(b => b.isActive).length} active batch{batches.filter(b => b.isActive).length !== 1 ? 'es' : ''}
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="btn-primary flex items-center"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Batch
        </button>
      </div>

      {/* Batch Cards */}
      <div className="card p-5">
        {loading ? (
          <LoadingSpinner />
        ) : batches.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Layers className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-sm font-semibold text-gray-900 mb-1">No batches yet</h3>
            <p className="text-sm text-gray-500">Add your first batch to get started.</p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="btn-primary mt-4 inline-flex items-center"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Batch
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {batches.map((batch) => (
              <div
                key={batch.id}
                className={`relative rounded-xl border p-5 flex flex-col gap-3 transition-all duration-150 ${
                  batch.isActive
                    ? 'border-indigo-200 bg-indigo-50/40'
                    : 'border-gray-200 bg-gray-50 opacity-60'
                }`}
              >
                {/* Status badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {batch.isActive ? (
                      <ToggleRight className="w-5 h-5 text-indigo-500 flex-shrink-0" />
                    ) : (
                      <ToggleLeft className="w-5 h-5 text-gray-400 flex-shrink-0" />
                    )}
                    <h3 className="font-semibold text-gray-900 text-sm leading-snug">{batch.name}</h3>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium flex-shrink-0 ${
                      batch.isActive
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {batch.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <p className="text-xs text-gray-400">
                  Created:{' '}
                  {batch.createdAt?.toDate
                    ? format(batch.createdAt.toDate(), 'MMM d, yyyy')
                    : '—'}
                </p>

                {/* Delete */}
                <button
                  onClick={() => handleDelete(batch.id, batch.name)}
                  className="mt-auto self-end inline-flex items-center gap-1.5 px-3 py-1.5 text-red-600 hover:bg-red-50 border border-red-200 rounded-lg text-xs font-medium transition-colors"
                  title="Delete batch"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Batch Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="flex justify-between items-center p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">Add New Batch</h2>
              <button
                onClick={() => { setIsModalOpen(false); setNewBatchName(''); }}
                className="text-gray-400 hover:text-gray-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddBatch} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Batch Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder='e.g. "Morning Batch A", "NEET Group", "Class 8 Evening"'
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                  value={newBatchName}
                  onChange={(e) => setNewBatchName(e.target.value)}
                />
              </div>
              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => { setIsModalOpen(false); setNewBatchName(''); }}
                  className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Add Batch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Batches;
