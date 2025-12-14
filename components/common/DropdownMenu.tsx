import React, { useState, useRef, useEffect } from 'react';
import MoreVerticalIcon from '../icons/MoreVerticalIcon';

export interface DropdownMenuItem {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    isDestructive?: boolean;
    isPromote?: boolean;
}

interface DropdownMenuProps {
    items: DropdownMenuItem[];
    className?: string;
}

const DropdownMenu: React.FC<DropdownMenuProps> = ({ items, className = '' }) => {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                menuRef.current &&
                !menuRef.current.contains(event.target as Node) &&
                buttonRef.current &&
                !buttonRef.current.contains(event.target as Node)
            ) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    useEffect(() => {
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('keydown', handleEscape);
        }

        return () => {
            document.removeEventListener('keydown', handleEscape);
        };
    }, [isOpen]);

    const handleItemClick = (item: DropdownMenuItem) => {
        item.onClick();
        setIsOpen(false);
    };

    if (items.length === 0) {
        return null;
    }

    return (
        <div className={`relative ${className}`}>
            <button
                ref={buttonRef}
                onClick={() => setIsOpen(!isOpen)}
                className="p-2 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-600/50 transition-colors"
                aria-label="Actions menu"
                aria-expanded={isOpen}
                aria-haspopup="true"
            >
                <MoreVerticalIcon />
            </button>

            {isOpen && (
                <div
                    ref={menuRef}
                    className="absolute right-0 top-full mt-1 z-50 min-w-[160px] bg-slate-700 border border-slate-600 rounded-md shadow-lg py-1 animate-in fade-in zoom-in-95 duration-100"
                    role="menu"
                >
                    {items.map((item, index) => (
                        <button
                            key={index}
                            onClick={() => handleItemClick(item)}
                            className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors ${item.isDestructive
                                    ? 'text-red-400 hover:bg-red-500/20'
                                    : item.isPromote
                                        ? 'text-blue-400 hover:bg-blue-500/20'
                                        : 'text-slate-200 hover:bg-slate-600'
                                }`}
                            role="menuitem"
                        >
                            {item.icon && <span className="w-5 h-5 flex-shrink-0">{item.icon}</span>}
                            <span>{item.label}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default DropdownMenu;
