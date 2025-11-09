import React from 'react';

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
}

const Pagination: React.FC<PaginationProps> = ({ currentPage, totalItems, itemsPerPage, onPageChange }) => {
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
                pageNumbers.push(<span key={`ellipsis-${l}`} className="px-2 py-2 text-slate-400">...</span>);
            }
        }
        pageNumbers.push(<PageButton key={i} page={i} isActive={currentPage === i} onClick={handlePageClick} />);
        l = i;
    }

    return pageNumbers;
  };

  return (
    <div className="flex items-center justify-center gap-2 mt-8">
      <button
        onClick={() => handlePageClick(currentPage - 1)}
        disabled={currentPage === 1}
        className="px-4 py-2 bg-slate-800 text-slate-300 rounded-md hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Previous
      </button>
      {renderPageNumbers()}
      <button
        onClick={() => handlePageClick(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="px-4 py-2 bg-slate-800 text-slate-300 rounded-md hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Next
      </button>
    </div>
  );
};

const PageButton: React.FC<{ page: number; isActive?: boolean; onClick: (page: number) => void }> = ({ page, isActive = false, onClick }) => (
    <button
        onClick={() => onClick(page)}
        className={`w-10 h-10 rounded-md transition-colors text-sm font-semibold ${
            isActive ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
        }`}
    >
        {page}
    </button>
);

export default Pagination;
