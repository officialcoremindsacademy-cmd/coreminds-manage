import { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../firebase';

const useBatches = () => {
  const [batches, setBatches] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(true);

  useEffect(() => {
    const fetchBatches = async () => {
      setBatchesLoading(true);
      try {
        const q = query(
          collection(db, 'batches'),
          where('isActive', '==', true),
          orderBy('createdAt', 'asc')
        );
        const snapshot = await getDocs(q);
        setBatches(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } catch (error) {
        console.error('Failed to fetch batches:', error);
        setBatches([]);
      } finally {
        setBatchesLoading(false);
      }
    };

    fetchBatches();
  }, []);

  return { batches, batchesLoading };
};

export default useBatches;
