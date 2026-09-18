import React from 'react';
import PageHeader from './common/PageHeader';

const TermsOfService: React.FC = () => {
    return (
        <div className="min-h-screen">
            <PageHeader />

            <main className="wide py-16">
                <div className="max-w-narrow">
                    <h1 className="text-display mb-8">Terms of Service</h1>

                    <div className="space-y-8 text-ink-muted">
                        <section>
                            <h2 className="text-h2 mb-4 text-ink">Service Description</h2>
                            <p>
                                This platform is a video index and library. It provides access to categorized dance video content.
                                The service is provided as-is, without any warranties or guarantees.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-h2 mb-4 text-ink">User Data</h2>
                            <p>
                                We do not store any personal information beyond what is necessary for authentication.
                                Video content and metadata are indexed for organizational purposes only.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-h2 mb-4 text-ink">Account Termination</h2>
                            <p>
                                We reserve the right to terminate or suspend any user account at any time, for any reason,
                                without prior notice.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-h2 mb-4 text-ink">No Guarantees</h2>
                            <p>
                                This service is provided without any guarantees of availability, accuracy, or fitness for
                                any particular purpose. We are not responsible for any loss or damage resulting from the
                                use of this platform.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-h2 mb-4 text-ink">Acceptable Use</h2>
                            <p>
                                Users must use the platform responsibly and in accordance with applicable laws.
                                Misuse of the platform may result in immediate account termination.
                            </p>
                        </section>

                        <section>
                            <h2 className="text-h2 mb-4 text-ink">Account and Data Deletion</h2>
                            <p>
                                To request account and data deletion, please contact{' '}
                                <a href="mailto:contact@example.com" className="text-signal transition hover:text-signal-pressed">
                                    contact@example.com
                                </a>
                                . All account and data deletion requests will be processed within 72 hours.
                            </p>
                        </section>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default TermsOfService;
