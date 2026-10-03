import React from 'react';

const RadioOption: React.FC<{ id: string, name: string, label: string, checked: boolean, onChange: () => void }> = ({ id, name, label, checked, onChange }) => (
  <div className="flex items-center">
    <input id={id} name={name} type="radio" checked={checked} onChange={onChange} className="h-4 w-4 accent-signal" />
    <label htmlFor={id} className="ml-2 flex items-center min-h-11 md:min-h-0 text-small text-ink">{label}</label>
  </div>
);

export default RadioOption;
