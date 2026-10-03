import React, { useState, useEffect, useCallback, createContext } from 'react';

interface RouterContextType {
    path: string;
    navigate: (to: string) => void;
}

export const RouterContext = createContext<RouterContextType | null>(null);

export const Router: React.FC<{children: React.ReactNode}> = ({ children }) => {
    const [path, setPath] = useState(window.location.pathname);

    const handlePopState = useCallback(() => {
        setPath(window.location.pathname);
    }, []);

    const navigate = useCallback((to: string) => {
        try {
            // Construct an absolute URL from the relative path to avoid resolution
            // issues in sandboxed/iframe environments that may have incorrect base URIs.
            const url = new URL(to, window.location.href);
            const isNewPage = url.pathname !== window.location.pathname;
            window.history.pushState({}, '', url.href);
            if (isNewPage) window.scrollTo(0, 0);
        } catch (e) {
            console.error('[Router] Error during pushState:', e);
        }
        setPath(to);
    }, []);

    useEffect(() => {
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [handlePopState]);

    const value = { path, navigate };

    return (
        <RouterContext.Provider value={value}>
            {children}
        </RouterContext.Provider>
    );
};