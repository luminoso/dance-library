import React from 'react';
import { createPortal } from 'react-dom';
import ToastMessage from './Toast';
import { useAppContext } from '../../context/AppContext';

const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useAppContext();

  const portalElement = document.body;

  return createPortal(
    // The one live region for every toast; a role on each toast as well would announce it twice.
    <div
      aria-live="polite"
      className="fixed inset-0 flex flex-col items-end justify-end p-4 sm:p-6 pointer-events-none z-[100]"
    >
      <div className="w-full max-w-dialog space-y-4">
        {toasts.map((toast) => (
          <ToastMessage
            key={toast.id}
            toast={toast}
            onRemove={removeToast}
          />
        ))}
      </div>
    </div>,
    portalElement
  );
};

export default ToastContainer;