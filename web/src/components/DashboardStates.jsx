import React from 'react';
import { AlertCircle } from 'lucide-react';

export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center py-16 text-slate-400 text-sm">
      {label}
    </div>
  );
}

export function ErrorState({ message }) {
  return (
    <div className="flex items-center gap-2 justify-center py-16 text-red-500 text-sm">
      <AlertCircle size={15} /> {message}
    </div>
  );
}

export function EmptyState({ message }) {
  return (
    <div className="flex items-center justify-center py-16 text-slate-400 text-sm">
      {message}
    </div>
  );
}
