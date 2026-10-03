import React from 'react';
import { useTranslation } from '../../i18n';
import Button from './Button';

const TAP_CLASS = 'min-h-11 min-w-11 md:min-h-0 md:min-w-0';

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
}

const Pagination: React.FC<PaginationProps> = ({ currentPage, totalItems, itemsPerPage, onPageChange }) => {
  const { t } = useTranslation();
  const totalPages = Math.ceil(totalItems / itemsPerPage);

  if (totalPages <= 1) {
    return null;
  }

  const handlePageClick = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      onPageChange(page);
    }
  };

  const renderPageNumbers = () => {
    const pageNumbers = [];
    const delta = 1;
    const left = currentPage - delta;
    const right = currentPage + delta;
    const range = [];

    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= left && i <= right)) {
            range.push(i);
        }
    }
    
    let l: number | null = null;
    for (const i of range) {
        if (l) {
            if (i - l === 2) {
                pageNumbers.push(<PageButton key={l + 1} page={l + 1} onClick={handlePageClick} />);
            } else if (i - l !== 1) {
                pageNumbers.push(<span key={`ellipsis-${l}`} className="px-2 text-ink-muted">...</span>);
            }
        }
        pageNumbers.push(<PageButton key={i} page={i} isActive={currentPage === i} onClick={handlePageClick} />);
        l = i;
    }

    return pageNumbers;
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 mt-8">
      <Button
        size="sm"
        variant="secondary"
        onClick={() => handlePageClick(currentPage - 1)}
        className={TAP_CLASS}
        disabled={currentPage === 1}
      >
        {t('pagination.previous')}
      </Button>
      {renderPageNumbers()}
      <Button
        size="sm"
        variant="secondary"
        onClick={() => handlePageClick(currentPage + 1)}
        className={TAP_CLASS}
        disabled={currentPage === totalPages}
      >
        {t('pagination.next')}
      </Button>
    </div>
  );
};

// The current page is a selection, so it takes the tab treatment rather than the amber fill.
const PageButton: React.FC<{ page: number; isActive?: boolean; onClick: (page: number) => void }> = ({ page, isActive = false, onClick }) => (
    isActive ? (
        <span aria-current="page" className={`${TAP_CLASS} inline-flex items-center justify-center px-3 py-2 border-b-2 border-signal text-small font-semibold text-signal tabular-nums`}>
            {page}
        </span>
    ) : (
        <Button size="sm" variant="secondary" className={`${TAP_CLASS} tabular-nums`} onClick={() => onClick(page)}>
            {page}
        </Button>
    )
);

export default Pagination;
