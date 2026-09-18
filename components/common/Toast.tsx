import React, { useEffect, useState } from 'react';
import type { Toast } from '../../types';
import { useTranslation } from '../../i18n';

// Matches the --duration-entrance token in index.css: the toast is unmounted
// once its fade has finished.
const ENTRANCE_MS = 180;

interface ToastProps {
  toast: Toast;
  onRemove: (id: string) => void;
}

const ToastMessage: React.FC<ToastProps> = ({ toast, onRemove }) => {
  const { t } = useTranslation();
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    // This effect handles the exit animation.
    const timer = setTimeout(() => {
      setIsExiting(true);
      // Allow time for the animation before removing from DOM
      const removeTimer = setTimeout(() => onRemove(toast.id), ENTRANCE_MS);
      return () => clearTimeout(removeTimer);
    }, 3700); // Start exit animation slightly before it's removed by the context

    return () => clearTimeout(timer);
  }, [toast.id, onRemove]);

  const handleRemove = () => {
    setIsExiting(true);
    setTimeout(() => onRemove(toast.id), ENTRANCE_MS);
  };

  const iconClasses = {
    success: 'text-ok',
    error: 'text-error',
    info: 'text-ink-muted',
  };

  const icon = {
    success: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    error: (
       <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    info: (
       <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  };

  return (
    <div
      className={`relative w-full max-w-sm p-4 bg-raised border border-hairline rounded-control shadow-overlay transition duration-entrance pointer-events-auto ${isExiting ? 'opacity-0 translate-x-full' : 'opacity-100 translate-x-0'}`}
      role={toast.type === 'error' ? 'alert' : 'status'}
    >
      <div className="flex items-center">
        <div className={`shrink-0 ${iconClasses[toast.type]}`}>{icon[toast.type]}</div>
        <div className="ml-3 flex-1 text-small text-ink">
          {toast.message}
        </div>
        <button onClick={handleRemove} className="ml-4 p-1 rounded-control text-ink-muted hover:text-ink hover:bg-surface transition">
          <span className="sr-only">{t('common.close')}</span>
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default ToastMessage;
