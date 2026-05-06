import React from 'react';

const StatCard = ({ title, value, icon: Icon, iconColor, bgColor, borderColor }) => {
  return (
    <div className={`bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden ${borderColor ? `border-l-4 ${borderColor}` : ''}`}>
      <div className="p-5 flex items-center gap-4">
        <div className={`flex-shrink-0 rounded-xl p-3 ${bgColor}`}>
          <Icon className={`h-6 w-6 ${iconColor}`} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-gray-500 truncate">{title}</p>
          <p className="text-2xl font-bold text-gray-900 mt-0.5">{value}</p>
        </div>
      </div>
    </div>
  );
};

export default StatCard;
