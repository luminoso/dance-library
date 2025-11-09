import React, { useState, useEffect, useCallback, createContext } from 'react';

interface RouterContextType {
    path: string;
    navigate: (to: string) => void;
}

export const RouterContext = createContext<RouterContextType | null>(null);

export const Router: React.FC<{children: React.ReactNode}> = ({ children }) => {
    const [path, setPath] = useState(window.location.pathname);

    const handlePopState = useCallback(() => {
        console.log('[Router] popstate event fired. New path:', window.location.pathname);
        setPath(window.location.pathname);
    }, []);

    const navigate = useCallback((to: string) => {
        console.log(`[Router] navigating from "${window.location.pathname}" to "${to}"`);
        try {
            // Construct an absolute URL from the relative path to avoid resolution
            // issues in sandboxed/iframe environments that may have incorrect base URIs.
            const absoluteUrl = new URL(to, window.location.href).href;
            window.history.pushState({}, '', absoluteUrl);
        } catch (e) {
            console.error('[Router] Error during pushState:', e);
        }
        setPath(to);
    }, []);

    useEffect(() => {
        console.log('[Router] mounted. Initial path:', window.location.pathname);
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