import React from 'react';

const TabButton: React.FC<{ label: string, isActive: boolean, onClick: () => void }> = ({ label, isActive, onClick }) => (
  <button
    role="tab"
    aria-selected={isActive}
    onClick={onClick}
    className={`min-h-11 md:min-h-0 px-4 py-2 border-b-2 text-small font-semibold whitespace-nowrap transition ${isActive
      ? 'border-signal text-signal'
      : 'border-transparent text-ink-muted hover:text-ink'
      }`}
  >
    {label}
  </button>
);

export default TabButton;
