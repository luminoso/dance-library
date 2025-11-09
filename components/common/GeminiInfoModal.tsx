import React, { useMemo } from 'react';
import { useAppContext } from '../../context/AppContext';
import { useTranslation } from '../../i18n';
import SparklesIcon from '../icons/SparklesIcon';

const GeminiInfoModal: React.FC = () => {
    const { state, dispatch } = useAppContext();
    const { t } = useTranslation();
    const { title, content, isLoading } = state.geminiInfo;

    const handleClose = () => {
        dispatch({ type: 'CLOSE_GEMINI_MODAL' });
    };

    const formattedContent = useMemo(() => {
        if (!content) return null;
        
        // Simple Markdown-to-JSX parser
        const lines = content.split('\n');
        return lines.map((line, index) => {
            if (line.startsWith('### ')) {
                return <h3 key={index} className="text-lg font-semibold mt-4 mb-1 text-indigo-300">{line.substring(4)}</h3>;
            }
            if (line.startsWith('## ')) {
                return <h2 key={index} className="text-xl font-bold mt-4 mb-2 text-indigo-300">{line.substring(3)}</h2>;
            }
            if (line.startsWith('# ')) {
                return <h1 key={index} className="text-2xl font-bold mt-4 mb-2 text-indigo-300">{line.substring(2)}</h1>;
            }
            if (line.startsWith('* ')) {
                return <li key={index} className="ml-6 list-disc">{line.substring(2)}</li>;
            }
            if (line.trim() === '') {
                return <br key={index} />;
            }
            // Handle bold text **text**
            const parts = line.split('**');
            return (
                <p key={index} className="text-slate-300 my-1">
                    {parts.map((part, i) =>
                        i % 2 === 1 ? <strong key={i}>{part}</strong> : part
                    )}
                </p>
            );
        });
    }, [content]);

    return (
        <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={handleClose}
        >
            <div
                className="bg-slate-800 w-full max-w-2xl rounded-lg shadow-2xl border border-slate-700 flex flex-col"
                onClick={e => e.stopPropagation()}
            >
                <div className="p-6 border-b border-slate-700">
                    <h3 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
                        <SparklesIcon className="h-6 w-6 text-indigo-400" />
                        {title}
                    </h3>
                </div>
                <div className="p-6 flex-grow overflow-y-auto max-h-[70vh]">
                    {isLoading ? (
                        <div className="flex items-center justify-center h-40">
                            <p className="text-slate-400">{t('geminiModal.loading')}</p>
                        </div>
                    ) : (
                        <div className="prose prose-invert prose-p:text-slate-300 prose-strong:text-slate-100">
                            {formattedContent}
                        </div>
                    )}
                </div>
                <div className="p-4 bg-slate-800/50 border-t border-slate-700 flex justify-end">
                     <button
                        type="button"
                        onClick={handleClose}
                        className="px-6 py-2 bg-indigo-600 rounded-md text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 focus:ring-offset-slate-800"
                    >
                        {t('common.cancel')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default GeminiInfoModal;