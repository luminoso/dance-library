import React, { useState, useRef, useEffect } from 'react';
import MoreVerticalIcon from '../icons/MoreVerticalIcon';
import { useTranslation } from '../../i18n';

export interface DropdownMenuItem {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    isDestructive?: boolean;
}

interface DropdownMenuProps {
    items: DropdownMenuItem[];
    className?: string;
    label?: string;
    icon?: React.ReactNode;
    // Shown above the items, such as the account details in the phone header.
    children?: React.ReactNode;
}

const DropdownMenu: React.FC<DropdownMenuProps> = ({ items, className = '', label, icon, children }) => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);

    const close = () => {
        setIsOpen(false);
        buttonRef.current?.focus();
    };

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
                close();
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
        close();
    };

    if (items.length === 0) {
        return null;
    }

    return (
        <div className={`relative ${className}`}>
            <button
                ref={buttonRef}
                onClick={() => setIsOpen(!isOpen)}
                className="p-2.5 md:p-2 rounded-control text-ink-muted hover:text-ink hover:bg-raised transition"
                aria-label={label ?? t('common.actionsMenu')}
                title={label}
                aria-expanded={isOpen}
                aria-haspopup="true"
            >
                {icon ?? <MoreVerticalIcon />}
            </button>

            {isOpen && (
                <div
                    ref={menuRef}
                    className="absolute right-0 top-full mt-1 z-50 min-w-40 bg-raised border border-hairline rounded-control shadow-overlay py-1 transition duration-entrance starting:opacity-0"
                >
                    {children}
                    {items.map((item, index) => (
                        <button
                            key={index}
                            onClick={() => handleItemClick(item)}
                            className={`w-full min-h-11 md:min-h-0 flex items-center gap-2 px-3 py-2 text-small text-left transition ${item.isDestructive
                                ? 'text-error hover:bg-error/10'
                                : 'text-ink hover:bg-surface'
                                }`}
                        >
                            {item.icon && <span className="w-5 h-5 shrink-0">{item.icon}</span>}
                            <span>{item.label}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default DropdownMenu;
