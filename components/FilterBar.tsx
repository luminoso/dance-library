import React, { useMemo } from 'react';
import SearchIcon from './icons/SearchIcon';
import ClearIcon from './icons/ClearIcon';
import { useTranslation } from '../i18n';
import { INITIAL_FILTERS } from '../services/constants';
import { useAppContext } from '../context/AppContext';

const FilterBar: React.FC = () => {
  const { t } = useTranslation();
  const { state, dispatch } = useAppContext();
  const { filters, filterOptions } = state;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const newFilters = { ...filters, [name]: value };
    
    if (name === 'dateRange' && value !== 'custom') {
      newFilters.customDate = '';
    }

    dispatch({ type: 'SET_FILTERS', payload: newFilters });
  };

  const handleResetFilters = () => {
    dispatch({ type: 'SET_FILTERS', payload: INITIAL_FILTERS });
  };
  
  const totalAllDances = useMemo(() => filterOptions.dances.reduce((sum, item) => sum + item.count, 0), [filterOptions.dances]);
  const totalAllMoves = useMemo(() => filterOptions.moves.reduce((sum, item) => sum + item.count, 0), [filterOptions.moves]);
  const totalAllCategories = useMemo(() => filterOptions.classLevels.reduce((s,i)=>s+i.count,0) + filterOptions.events.reduce((s,i)=>s+i.count,0), [filterOptions.classLevels, filterOptions.events]);

  return (
    <div className="bg-slate-900/70 backdrop-blur-md p-4 border-b border-slate-800">
      <div className="container mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          {/* General Search */}
          <div className="relative lg:col-span-2">
            <label htmlFor="generalSearch" className="block text-xs font-medium text-slate-400 mb-1">{t('filter.searchLabel')}</label>
            <input
              type="text"
              id="generalSearch"
              name="generalSearch"
              placeholder={t('filter.searchPlaceholder')}
              value={filters.generalSearch}
              onChange={handleInputChange}
              className={`w-full pl-10 pr-4 py-2 bg-slate-800 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                filters.generalSearch ? 'border-indigo-500' : 'border-slate-700'
              }`}
            />
            <div className="absolute left-3 bottom-2.5 text-slate-400">
              <SearchIcon />
            </div>
          </div>
          
          {/* Category Filter */}
          <div>
            <label htmlFor="context" className="block text-xs font-medium text-slate-400 mb-1">{t('filter.categoryLabel')}</label>
            <select
                id="context"
                name="context"
                value={filters.context}
                onChange={handleInputChange}
                className={`w-full py-2 px-3 bg-slate-800 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                filters.context ? 'border-indigo-500' : 'border-slate-700'
                }`}
            >
                <option value="">{t('filter.allCategories')} ({totalAllCategories})</option>
                {filterOptions.classLevels.length > 0 && (
                <optgroup label={t('filter.classes')}>
                    {filterOptions.classLevels.map(level => <option key={`class:${level.name}`} value={`class:${level.name}`}>{level.name} ({level.count})</option>)}
                </optgroup>
                )}
                {filterOptions.events.length > 0 && (
                <optgroup label={t('filter.events')}>
                    {filterOptions.events.map(event => <option key={`event:${event.name}`} value={`event:${event.name}`}>{event.name} ({event.count})</option>)}
                </optgroup>
                )}
            </select>
          </div>

          {/* Dance Type Filter */}
          <div>
            <label htmlFor="danceType" className="block text-xs font-medium text-slate-400 mb-1">{t('filter.danceTypeLabel')}</label>
            <select
              id="danceType"
              name="danceType"
              value={filters.danceType}
              onChange={handleInputChange}
              className={`w-full py-2 px-3 bg-slate-800 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                filters.danceType ? 'border-indigo-500' : 'border-slate-700'
              }`}
            >
              <option value="">{t('filter.all')} ({totalAllDances})</option>
              {filterOptions.dances.map(type => <option key={type.name} value={type.name}>{type.name} ({type.count})</option>)}
            </select>
          </div>

          {/* Move Filter */}
          <div>
            <label htmlFor="move" className="block text-xs font-medium text-slate-400 mb-1">{t('filter.moveNameLabel')}</label>
            <select
              id="move"
              name="move"
              value={filters.move}
              onChange={handleInputChange}
              className={`w-full py-2 px-3 bg-slate-800 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                filters.move ? 'border-indigo-500' : 'border-slate-700'
              }`}
            >
              <option value="">{t('filter.allMoves')} ({totalAllMoves})</option>
              {filterOptions.moves.map(move => (
                <option key={`${move.name}-${move.dance}`} value={move.name}>
                  {move.name} {filters.danceType ? '' : `(${move.dance})`} ({move.count})
                </option>
              ))}
            </select>
          </div>
          
          {/* Sort By */}
          <div>
            <label htmlFor="sortBy" className="block text-xs font-medium text-slate-400 mb-1">{t('filter.sortByLabel')}</label>
            <select
              id="sortBy"
              name="sortBy"
              value={filters.sortBy}
              onChange={handleInputChange}
              className={`w-full py-2 px-3 bg-slate-800 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                filters.sortBy ? 'border-indigo-500' : 'border-slate-700'
              }`}
            >
              <option value="dateAdded_desc">{t('filter.sortOptions.dateAdded_desc')}</option>
              <option value="dateAdded_asc">{t('filter.sortOptions.dateAdded_asc')}</option>
              <option value="videoLength_desc">{t('filter.sortOptions.videoLength_desc')}</option>
              <option value="videoLength_asc">{t('filter.sortOptions.videoLength_asc')}</option>
              <option value="numberOfMoves_desc">{t('filter.sortOptions.numberOfMoves_desc')}</option>
              <option value="numberOfMoves_asc">{t('filter.sortOptions.numberOfMoves_asc')}</option>
            </select>
          </div>
        </div>
        <div className="flex items-center justify-end mt-4 gap-4">
            <button 
                onClick={handleResetFilters} 
                className="flex items-center gap-2 px-3 py-1.5 bg-slate-700 text-slate-300 text-sm rounded-lg hover:bg-slate-600 transition-colors"
                title={t('filter.reset')}
            >
                <ClearIcon />
                {t('filter.reset')}
            </button>
        </div>
      </div>
    </div>
  );
};

export default FilterBar;