import React from 'react';
import { useTranslation } from '../i18n';
import Link from './routing/Link';

const PrivacyPolicy: React.FC = () => {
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
                <h1 className="text-4xl font-bold mb-8">Privacy Policy</h1>

                <div className="space-y-8 text-slate-300">
                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-white">Information Collection</h2>
                        <p>
                            We collect information that you provide when creating an account, including your name and email address.
                            This information is used solely for authentication and user identification purposes.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-white">Data Usage</h2>
                        <p>
                            Your personal information is used to provide access to the platform and to maintain the functionality
                            of your account. We do not share your information with third parties.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-white">Data Security</h2>
                        <p>
                            We implement appropriate security measures to protect your personal information from unauthorized
                            access or disclosure.
                        </p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-semibold mb-4 text-white">Contact</h2>
                        <p>
                            For any questions regarding this privacy policy, please contact the site administrator.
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

export default PrivacyPolicy;
