import React from 'react';
import { useNavigate } from '../../hooks/useRouter';

interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
    to: string;
    transition?: boolean;
}

const Link: React.FC<LinkProps> = ({ to, transition, onClick, children, ...props }) => {
    const navigate = useNavigate();

    const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        // A modified or middle click opens a new tab or window, which the browser does from the href.
        // onClick runs only when the link navigates in place.
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onClick?.(e);
        navigate(to, { transition });
    };

    return (
        <a href={to} {...props} onClick={handleClick}>
            {children}
        </a>
    );
};

export default Link;
