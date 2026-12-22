import React from 'react';

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="card border-dashed border-stone-300 bg-stone-50/60 p-8 sm:p-10 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center mb-3">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="text-base font-bold text-stone-800">{title}</h3>
      {description && (
        <p className="mt-1 text-sm text-stone-500 max-w-md">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
