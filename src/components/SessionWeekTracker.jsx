import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { CheckCircle2, AlertCircle } from 'lucide-react';

const SessionWeekTracker = ({ className, weekStart }) => {
  const [sessionCount, setSessionCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSessionCount = async () => {
      setLoading(true);
      try {
        const q = query(
          collection(db, 'sessions'),
          where('classId', '==', className),
          where('weekStart', '==', weekStart)
        );
        const snapshot = await getDocs(q);
        setSessionCount(snapshot.size);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    if (className && weekStart) {
      fetchSessionCount();
    }
  }, [className, weekStart]);

  if (loading) {
    return <div className="h-20 bg-gray-100 rounded-lg animate-pulse" />;
  }

  const minSessions = 4;
  const isBelowMin = sessionCount < minSessions;
  const isMet = sessionCount === minSessions;
  const isAbove = sessionCount > minSessions;

  let statusColor = 'bg-red-100 text-red-800';
  let statusText = `Below minimum (need ${minSessions})`;
  let Icon = AlertCircle;

  if (isMet) {
    statusColor = 'bg-green-100 text-green-800';
    statusText = 'Minimum met ✓';
    Icon = CheckCircle2;
  } else if (isAbove) {
    statusColor = 'bg-green-100 text-green-800';
    statusText = `Above target ✓ (+${sessionCount - minSessions} extra)`;
    Icon = CheckCircle2;
  }

  const bubbles = [];
  const maxDisplay = Math.max(minSessions, sessionCount);
  
  for (let i = 0; i < maxDisplay; i++) {
    let bubbleColor = 'bg-gray-200';
    if (i < sessionCount) {
      bubbleColor = i < minSessions ? 'bg-green-500' : 'bg-blue-500';
    }
    bubbles.push(
      <div key={i} className={`w-4 h-4 rounded-full ${bubbleColor} transition-colors`} />
    );
  }

  return (
    <div className="card p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div>
        <h4 className="font-semibold text-gray-900">{className}</h4>
        <p className="text-sm text-gray-500">{sessionCount} sessions taken this week</p>
      </div>
      <div className="flex flex-col items-end gap-2">
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColor}`}>
          <Icon className="w-3 h-3 mr-1" />
          {statusText}
        </span>
        <div className="flex space-x-1.5">
          {bubbles}
        </div>
      </div>
    </div>
  );
};

export default SessionWeekTracker;
