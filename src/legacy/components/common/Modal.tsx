import React, { useId, useState } from 'react';
import { useTranslation } from '../../i18n';
import { useDialog } from '../../hooks/useDialog';
import Button from './Button';

interface ModalProps {
  title: string;
  children?: React.ReactNode;
  onClose: () => void;
  onConfirm: (inputValue?: any) => void;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  pending?: boolean;
  inputType?: 'text' | 'select';
  inputLabel?: string;
  selectOptions?: string[];
  /** With inputType text, the confirm stays disabled until the input matches this. */
  requiredInput?: string;
}

const FIELD_CLASS = 'w-full min-h-11 md:min-h-0 bg-base border border-hairline rounded-control py-2 px-4 text-body';
const LABEL_CLASS = 'block text-small font-medium text-ink-muted mb-1';

const Modal: React.FC<ModalProps> = ({
  title,
  children,
  onClose,
  onConfirm,
  confirmLabel,
  cancelLabel,
  isDestructive = false,
  pending = false,
  inputType,
  inputLabel,
  selectOptions = [],
  requiredInput,
}) => {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState(inputType === 'select' ? selectOptions[0] || '' : '');
  const panelRef = useDialog(onClose);
  const titleId = useId();

  const handleConfirm = () => {
    onConfirm(inputValue);
  };

  const finalConfirmLabel = confirmLabel || t('common.confirm');

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition duration-entrance starting:opacity-0"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="bg-raised w-full max-w-dialog rounded-control shadow-overlay p-6 border border-hairline"
        onClick={e => e.stopPropagation()}
      >
        <h2 id={titleId} className="text-h2 mb-4">{title}</h2>

        {children}

        {inputType === 'text' && (
          <div className="mt-4">
            <label htmlFor="modal-input" className={LABEL_CLASS}>{inputLabel}</label>
            <input
              type="text"
              id="modal-input"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className={FIELD_CLASS}
              autoFocus
            />
          </div>
        )}

        {inputType === 'select' && (
          <div className="mt-4">
            <label htmlFor="modal-select" className={LABEL_CLASS}>{inputLabel}</label>
            <select
              id="modal-select"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className={FIELD_CLASS}
              autoFocus
            >
              {selectOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          </div>
        )}

        <div className="flex justify-end gap-4 pt-6">
          <Button variant="secondary" className="min-h-11 md:min-h-0" onClick={onClose} disabled={pending}>
            {cancelLabel || t('common.cancel')}
          </Button>
          <Button
            variant={isDestructive ? 'danger' : 'primary'}
            className="min-h-11 md:min-h-0"
            onClick={handleConfirm}
            pending={pending}
            disabled={(requiredInput !== undefined && inputValue.trim() !== requiredInput) || (inputType === 'select' && !inputValue)}
          >
            {finalConfirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Modal;
