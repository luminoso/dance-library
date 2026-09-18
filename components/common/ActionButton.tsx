import React from 'react';

const ActionButton: React.FC<{ icon: React.ReactNode, title: string, onClick: () => void, isDestructive?: boolean }> = ({ icon, title, onClick, isDestructive }) => (
  <button
    onClick={onClick}
    title={title}
    className={`p-2 rounded-control transition ${isDestructive ? 'text-error hover:bg-error/15' : 'text-ink-muted hover:text-ink hover:bg-raised'}`}
  >
    {icon}
  </button>
);

export default ActionButton;
