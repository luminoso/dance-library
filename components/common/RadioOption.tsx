import React from 'react';

const RadioOption: React.FC<{ id: string, name: string, label: string, checked: boolean, onChange: () => void }> = ({ id, name, label, checked, onChange }) => (
  <div className="flex items-center">
    <input id={id} name={name} type="radio" checked={checked} onChange={onChange} className="h-4 w-4 text-blue-600 border-slate-500 focus:ring-blue-500" />
    <label htmlFor={id} className="ml-2 block text-sm text-slate-300">{label}</label>
  </div>
);

export default RadioOption;
