import React from 'react';
import PageHeader from './common/PageHeader';

const PrivacyPolicy: React.FC = () => {
    return (
        <div className="min-h-screen">
            <PageHeader />

            <main className="wide py-16">
                <div className="max-w-narrow">
                    <h1 className="text-display mb-8">Privacy Policy</h1>

                    <div className="space-y-8 text-ink-muted">
                        <section>
                            <h2 className="text-h2 mb-4 text-ink">Information Collection</h2>
                            <p>
                                We collect information that you provide when creating an account, including your name and email address.
                                This information is used solely for authentication and user identification purposes.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-h2 mb-4 text-ink">Data Usage</h2>
                            <p>
                                Your personal information is used to provide access to the platform and to maintain the functionality
                                of your account. We do not share your information with third parties.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-h2 mb-4 text-ink">Data Security</h2>
                            <p>
                                We implement appropriate security measures to protect your personal information from unauthorized
                                access or disclosure.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-h2 mb-4 text-ink">Contact</h2>
                            <p>
                                For any questions regarding this privacy policy, please contact the site administrator.
                            </p>
                        </section>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default PrivacyPolicy;
