import React from 'react';
import { Loader2 } from 'lucide-react';

const LoadingSpinner = ({ fullScreen = false }) => {
  const content = (
    <div className="flex flex-col items-center justify-center p-4">
      <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      <p className="mt-2 text-sm text-gray-500">Loading...</p>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        {content}
      </div>
    );
  }

  return content;
};

export default LoadingSpinner;
