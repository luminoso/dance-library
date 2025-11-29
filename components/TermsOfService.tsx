import React from 'react';
import { useTranslation } from '../i18n';
import Link from './routing/Link';

const TermsOfService: React.FC = () => {
    const { t } = useTranslation();

    return (
        <div className="min-h-screen bg-slate-900 text-slate-100 font-sans">
            <div className="w-full h-1 bg-gradient-to-r from-blue-500 via-cyan-500 to-teal-500"></div>

            <header className="bg-slate-800 p-4 shadow-md border-b border-slate-700">
                <div className="container mx-auto flex justify-between items-center">
                    <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
                        <Link to="/" className="hover:text-blue-400 transition-colors">{t('app.title')}</Link>
                    </h1>
                </div>
            </header>

            <main className="container mx-auto px-4 py-16 max-w-4xl">
                <h1 className="text-4xl font-bold mb-8">Terms of Service</h1>

                <div className="space-y-8 text-slate-300">
                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-white">Service Description</h2>
                        <p>
                            This platform is a video index and library. It provides access to categorized dance video content.
                            The service is provided as-is, without any warranties or guarantees.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-white">User Data</h2>
                        <p>
                            We do not store any personal information beyond what is necessary for authentication.
                            Video content and metadata are indexed for organizational purposes only.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-white">Account Termination</h2>
                        <p>
                            We reserve the right to terminate or suspend any user account at any time, for any reason,
                            without prior notice.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-white">No Guarantees</h2>
                        <p>
                            This service is provided without any guarantees of availability, accuracy, or fitness for
                            any particular purpose. We are not responsible for any loss or damage resulting from the
                            use of this platform.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-white">Acceptable Use</h2>
                        <p>
                            Users must use the platform responsibly and in accordance with applicable laws.
                            Misuse of the platform may result in immediate account termination.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-white">Account and Data Deletion</h2>
                        <p>
                            To request account and data deletion, please contact{' '}
                            <a href="mailto:contact@example.com" className="text-blue-400 hover:text-blue-300 transition-colors">
                                contact@example.com
                            </a>
                            . All account and data deletion requests will be processed within 72 hours.
                        </p>
                    </section>
                </div>

                <div className="mt-16">
                    <Link to="/" className="text-blue-400 hover:text-blue-300 transition-colors">
                        ← Back to Home
                    </Link>
                </div>
            </main>
        </div>
    );
};

export default TermsOfService;
