import React from 'react';
import Link from './routing/Link';
import { useTranslation } from '../i18n';

const Footer: React.FC = () => {
    const { t } = useTranslation();
    const currentYear = new Date().getFullYear();

    return (
        <footer className="bg-surface border-t border-hairline mt-16 py-4">
            <div className="wide">
                <p className="text-micro text-ink-muted">
                    {t('footer.copyright', { year: currentYear })}
                    <Link to="/privacy" className="ml-2 transition hover:text-ink">
                        {t('footer.privacy')}
                    </Link>
                    <span className="mx-2">·</span>
                    <Link to="/terms" className="transition hover:text-ink">
                        {t('footer.terms')}
                    </Link>
                </p>
            </div>
        </footer>
    );
};

export default Footer;
