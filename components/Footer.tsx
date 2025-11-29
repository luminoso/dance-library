import React from 'react';
import Link from './routing/Link';

const Footer: React.FC = () => {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="bg-slate-800 border-t border-slate-700 mt-16 py-4">
            <div className="container mx-auto px-4 text-center">
                <p className="text-xs text-slate-500">
                    © {currentYear} Dance Move Library.
                    <Link to="/privacy" className="ml-2 hover:text-slate-400 transition-colors">
                        Privacy Policy
                    </Link>
                    <span className="mx-2">·</span>
                    <Link to="/terms" className="hover:text-slate-400 transition-colors">
                        Terms of Service
                    </Link>
                </p>
            </div>
        </footer>
    );
};

export default Footer;
