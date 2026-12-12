import React from 'react';
import { CheckCircle2 } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export const Toast: React.FC<ToastProps> = ({ message }) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[#363B38] text-[#FAF6EF] text-sm font-medium shadow-cozy-lg flex items-center gap-2 whitespace-nowrap max-w-[90vw]"
    >
      <CheckCircle2 className="w-4 h-4 text-[#B5C9B2] shrink-0" />
      <span className="truncate">{message}</span>
    </div>
  );
};
