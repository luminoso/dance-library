import React, { useState } from 'react';
import { useTranslation } from '../../i18n';

interface ModalProps {
  title: string;
  children?: React.ReactNode;
  onClose: () => void;
  onConfirm: (inputValue?: any) => void;
  confirmLabel?: string;
  isDestructive?: boolean;
  inputType?: 'text' | 'select';
  inputLabel?: string;
  selectOptions?: string[];
}

const Modal: React.FC<ModalProps> = ({
  title,
  children,
  onClose,
  onConfirm,
  confirmLabel,
  isDestructive = false,
  inputType,
  inputLabel,
  selectOptions = [],
}) => {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState(inputType === 'select' ? selectOptions[0] || '' : '');

  const handleConfirm = () => {
    onConfirm(inputValue);
  };
  
  const finalConfirmLabel = confirmLabel || t('common.confirm');

  return (
    <div 
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div 
        className="bg-slate-800 w-full max-w-md rounded-lg shadow-2xl p-6 border border-slate-700"
        onClick={e => e.stopPropagation()}
      >
        <h3 className="text-2xl font-bold mb-4 text-slate-100">{title}</h3>
        
        {children}

        {inputType === 'text' && (
          <div className="mt-4">
            <label htmlFor="modal-input" className="block text-sm font-medium text-slate-300 mb-1">{inputLabel}</label>
            <input
              type="text"
              id="modal-input"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              autoFocus
            />
          </div>
        )}
        
        {inputType === 'select' && (
          <div className="mt-4">
            <label htmlFor="modal-select" className="block text-sm font-medium text-slate-300 mb-1">{inputLabel}</label>
            <select
              id="modal-select"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="w-full bg-slate-700 border border-slate-600 rounded-md py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              autoFocus
            >
              {selectOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          </div>
        )}

        <div className="flex justify-end gap-4 pt-6">
          <button 
            type="button" 
            onClick={onClose} 
            className="px-6 py-2 border border-slate-600 rounded-md text-sm font-medium text-slate-300 hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500 focus:ring-offset-slate-800"
          >
            {t('common.cancel')}
          </button>
          <button 
            type="button" 
            onClick={handleConfirm}
            className={`px-6 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-800 ${
              isDestructive 
                ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500' 
                : 'bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500'
            }`}
          >
            {finalConfirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Modal;