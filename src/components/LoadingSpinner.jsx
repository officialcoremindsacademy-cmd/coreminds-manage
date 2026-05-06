import React from 'react';
import { Loader2 } from 'lucide-react';

const LoadingSpinner = ({ fullScreen = false, message = 'Loading...' }) => {
  const content = (
    <div className="flex flex-col items-center justify-center p-8">
      <div className="relative">
        <div className="w-12 h-12 rounded-full border-4 border-indigo-100" />
        <Loader2 className="w-12 h-12 text-indigo-600 animate-spin absolute top-0 left-0" />
      </div>
      <p className="mt-4 text-sm font-medium text-gray-500">{message}</p>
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
