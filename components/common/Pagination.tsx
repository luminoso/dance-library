import React from 'react';
import { useTranslation } from '../../i18n';
import Button from './Button';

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
        disabled={currentPage === 1}
      >
        {t('pagination.previous')}
      </Button>
      {renderPageNumbers()}
      <Button
        size="sm"
        variant="secondary"
        onClick={() => handlePageClick(currentPage + 1)}
        disabled={currentPage === totalPages}
      >
        {t('pagination.next')}
      </Button>
    </div>
  );
};

const PageButton: React.FC<{ page: number; isActive?: boolean; onClick: (page: number) => void }> = ({ page, isActive = false, onClick }) => (
    <Button
        size="sm"
        variant={isActive ? 'primary' : 'secondary'}
        className="tabular-nums"
        aria-current={isActive ? 'page' : undefined}
        onClick={() => onClick(page)}
    >
        {page}
    </Button>
);

export default Pagination;
