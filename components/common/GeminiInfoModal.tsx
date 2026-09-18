import React, { useMemo } from 'react';
import { useAppContext } from '../../context/AppContext';
import { useTranslation } from '../../i18n';
import InfoIcon from '../icons/InfoIcon';
import Button from './Button';

const GeminiInfoModal: React.FC = () => {
    const { geminiInfo, closeGeminiInfo } = useAppContext();
    const { t } = useTranslation();
    const { title, content, isLoading } = geminiInfo;

    const formattedContent = useMemo(() => {
        if (!content) return null;
        
        // Simple Markdown-to-JSX parser
        const lines = content.split('\n');
        return lines.map((line, index) => {
            if (line.startsWith('### ')) {
                return <h3 key={index} className="text-h3 mt-4 mb-1">{line.substring(4)}</h3>;
            }
            if (line.startsWith('## ')) {
                return <h2 key={index} className="text-h2 mt-4 mb-2">{line.substring(3)}</h2>;
            }
            if (line.startsWith('# ')) {
                return <h1 key={index} className="text-h1 mt-4 mb-2">{line.substring(2)}</h1>;
            }
            if (line.startsWith('* ')) {
                return <li key={index} className="ml-6 list-disc text-body my-1">{line.substring(2)}</li>;
            }
            if (line.trim() === '') {
                return <br key={index} />;
            }
            // Handle bold text **text**
            const parts = line.split('**');
            return (
                <p key={index} className="text-body my-1">
                    {parts.map((part, i) =>
                        i % 2 === 1 ? <strong key={i}>{part}</strong> : part
                    )}
                </p>
            );
        });
    }, [content]);

    return (
        <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition duration-entrance starting:opacity-0"
            onClick={closeGeminiInfo}
        >
            <div
                className="bg-raised w-full max-w-2xl rounded-control shadow-overlay border border-hairline flex flex-col"
                onClick={e => e.stopPropagation()}
            >
                <div className="p-6 border-b border-hairline">
                    <h3 className="text-h1 flex items-center gap-2">
                        <InfoIcon />
                        {title}
                    </h3>
                </div>
                <div className="p-6 grow overflow-y-auto max-h-[70vh]">
                    {isLoading ? (
                        <div className="space-y-4" role="status">
                            <span className="sr-only">{t('geminiModal.loading')}</span>
                            <div className="h-4 w-1/3 bg-skeleton rounded-control" />
                            <div className="h-4 bg-skeleton rounded-control" />
                            <div className="h-4 w-4/5 bg-skeleton rounded-control" />
                        </div>
                    ) : (
                        formattedContent
                    )}
                </div>
                <div className="p-4 border-t border-hairline flex justify-end">
                    <Button variant="secondary" onClick={closeGeminiInfo}>
                        {t('common.close')}
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default GeminiInfoModal;
