import React from 'react';
import { createPortal } from 'react-dom';
import type { Toast } from '../../types';
import ToastMessage from './Toast';
import { useAppContext } from '../../context/AppContext';

interface ToastContainerProps {
  toasts: Toast[];
}

const ToastContainer: React.FC<ToastContainerProps> = ({ toasts }) => {
  const { dispatch } = useAppContext();

  const handleRemoveToast = (id: string) => {
    dispatch({ type: 'REMOVE_TOAST', payload: id });
  };
  
  const portalElement = document.body;

  return createPortal(
    <div
      aria-live="assertive"
      className="fixed inset-0 flex flex-col items-end px-4 py-6 pointer-events-none sm:p-6 z-[100]"
    >
      <div className="w-full max-w-sm space-y-4">
        {toasts.map((toast) => (
          <ToastMessage
            key={toast.id}
            toast={toast}
            onRemove={handleRemoveToast}
          />
        ))}
      </div>
    </div>,
    portalElement
  );
};

export default ToastContainer;