import React, { useId, useMemo } from 'react';
import { useAppContext } from '../../context/AppContext';
import { useTranslation } from '../../i18n';
import { useDialog } from '../../hooks/useDialog';
import InfoIcon from '../icons/InfoIcon';
import Button from './Button';

const renderInline = (line: string) =>
    line.split('**').map((part, index) => (index % 2 === 1 ? <strong key={index}>{part}</strong> : part));

const GeminiInfoModal: React.FC = () => {
    const { geminiInfo, closeGeminiInfo } = useAppContext();
    const { t } = useTranslation();
    const { title, content, isLoading } = geminiInfo;
    const panelRef = useDialog(closeGeminiInfo);
    const titleId = useId();

    const formattedContent = useMemo(() => {
        if (!content) return null;

        const blocks: React.ReactNode[] = [];
        let bullets: string[] = [];

        const flushBullets = () => {
            if (bullets.length === 0) return;
            blocks.push(
                <ul key={`list-${blocks.length}`} className="ml-6 list-disc space-y-1">
                    {bullets.map((item, index) => <li key={index} className="text-body">{renderInline(item)}</li>)}
                </ul>
            );
            bullets = [];
        };

        content.split('\n').forEach(line => {
            if (line.startsWith('* ')) {
                bullets.push(line.substring(2));
                return;
            }
            flushBullets();
            if (line.startsWith('### ')) {
                blocks.push(<h4 key={blocks.length} className="text-h3 mt-4 mb-1">{line.substring(4)}</h4>);
            } else if (line.startsWith('## ')) {
                blocks.push(<h3 key={blocks.length} className="text-h3 mt-4 mb-2">{line.substring(3)}</h3>);
            } else if (line.startsWith('# ')) {
                blocks.push(<h3 key={blocks.length} className="text-h2 mt-4 mb-2">{line.substring(2)}</h3>);
            } else if (line.trim() !== '') {
                blocks.push(<p key={blocks.length} className="text-body my-2">{renderInline(line)}</p>);
            }
        });
        flushBullets();

        return blocks;
    }, [content]);

    return (
        <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition duration-entrance starting:opacity-0"
            onClick={closeGeminiInfo}
        >
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className="bg-raised w-full max-w-narrow rounded-control shadow-overlay border border-hairline flex flex-col"
                onClick={e => e.stopPropagation()}
            >
                <div className="p-6 border-b border-hairline">
                    <h2 id={titleId} className="text-h2 flex items-center gap-2">
                        <InfoIcon />
                        {title}
                    </h2>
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
