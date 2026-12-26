import React, { useMemo, useState } from 'react';
import SearchIcon from './icons/SearchIcon';
import ClearIcon from './icons/ClearIcon';
import { useTranslation } from '../i18n';
import Button from './common/Button';
import { INITIAL_FILTERS } from '../services/constants';
import { useLibrary } from '../context/LibraryContext';
import type { FilterOptions, Filters } from '../types';

const LABEL_CLASS = 'block text-micro text-ink-muted mb-1';
const FIELD_CLASS = 'w-full h-11 lg:h-10 py-2 px-4 bg-raised text-ink text-body rounded-control border transition';
// The counts live inside the native option text, so the selects align them.
const SELECT_CLASS = `${FIELD_CLASS} tabular-nums`;
const fieldBorder = (isActive: boolean) => (isActive ? 'border-signal' : 'border-hairline');

const FilterBar: React.FC = () => {
  const { t } = useTranslation();
  const { filters, filterOptions, setFilters } = useLibrary();
  const [showMore, setShowMore] = useState(false);
  const hiddenApplied = [filters.context, filters.move, filters.sortBy !== INITIAL_FILTERS.sortBy].filter(Boolean).length;
  // Fades in on open and closes at once; display: none keeps the closed fields out of the tab order.
  const moreClass = showMore ? 'transition duration-entrance starting:opacity-0' : 'hidden lg:block';
  const isFiltered = (Object.keys(INITIAL_FILTERS) as (keyof Filters)[]).some(key => filters[key] !== INITIAL_FILTERS[key]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFilters({ ...filters, [name]: value });
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const totalAllDances = useMemo(() => filterOptions.dances.reduce((sum, item) => sum + item.count, 0), [filterOptions.dances]);
  const totalAllMoves = useMemo(() => filterOptions.moves.reduce((sum, item) => sum + item.count, 0), [filterOptions.moves]);
  const totalAllCategories = useMemo(() => filterOptions.classLevels.reduce((s, i) => s + i.count, 0) + filterOptions.events.reduce((s, i) => s + i.count, 0), [filterOptions.classLevels, filterOptions.events]);
  const movesByDance = useMemo(() => {
    const groups = new Map<string, FilterOptions['moves']>();
    for (const move of filterOptions.moves) {
      const group = groups.get(move.dance);
      if (group) group.push(move);
      else groups.set(move.dance, [move]);
    }
    return groups;
  }, [filterOptions.moves]);

  return (
    <div className="bg-surface border-b border-hairline py-4">
      <div className="wide">
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          {/* General Search */}
          <div className="col-span-2">
            <label htmlFor="generalSearch" className={LABEL_CLASS}>{t('filter.searchLabel')}</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none">
                <SearchIcon />
              </span>
              <input
                type="text"
                id="generalSearch"
                name="generalSearch"
                placeholder={t('filter.searchPlaceholder')}
                value={filters.generalSearch}
                onChange={handleInputChange}
                className={`${FIELD_CLASS} pl-12 ${fieldBorder(Boolean(filters.generalSearch))}`}
              />
            </div>
          </div>

          {/* Category Filter */}
          <div className={moreClass}>
            <label htmlFor="context" className={LABEL_CLASS}>{t('filter.categoryLabel')}</label>
            <select
              id="context"
              name="context"
              value={filters.context}
              onChange={handleInputChange}
              className={`${SELECT_CLASS} ${fieldBorder(Boolean(filters.context))}`}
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
          <div className={showMore ? '' : 'col-span-2 lg:col-span-1'}>
            <label htmlFor="danceType" className={LABEL_CLASS}>{t('filter.danceTypeLabel')}</label>
            <select
              id="danceType"
              name="danceType"
              value={filters.danceType}
              onChange={handleInputChange}
              className={`${SELECT_CLASS} ${fieldBorder(Boolean(filters.danceType))}`}
            >
              <option value="">{t('filter.all')} ({totalAllDances})</option>
              {filterOptions.dances.map(type => <option key={type.name} value={type.name}>{type.name} ({type.count})</option>)}
            </select>
          </div>

          {/* Move Filter */}
          <div className={moreClass}>
            <label htmlFor="move" className={LABEL_CLASS}>{t('filter.moveNameLabel')}</label>
            <select
              id="move"
              name="move"
              value={filters.move}
              onChange={handleInputChange}
              className={`${SELECT_CLASS} ${fieldBorder(Boolean(filters.move))}`}
            >
              <option value="">{t('filter.allMoves')} ({totalAllMoves})</option>
              {Array.from(movesByDance, ([dance, moves]) => (
                <optgroup key={dance} label={dance}>
                  {moves.map(move => <option key={`${move.name}-${dance}`} value={move.name}>{move.name} ({move.count})</option>)}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Sort By */}
          <div className={moreClass}>
            <label htmlFor="sortBy" className={LABEL_CLASS}>{t('filter.sortByLabel')}</label>
            <select
              id="sortBy"
              name="sortBy"
              value={filters.sortBy}
              onChange={handleInputChange}
              className={`${SELECT_CLASS} ${fieldBorder(filters.sortBy !== INITIAL_FILTERS.sortBy)}`}
            >
              <option value="date_desc">{t('filter.sortOptions.date_desc')}</option>
              <option value="date_asc">{t('filter.sortOptions.date_asc')}</option>
              <option value="videoLength_desc">{t('filter.sortOptions.videoLength_desc')}</option>
              <option value="videoLength_asc">{t('filter.sortOptions.videoLength_asc')}</option>
              <option value="numberOfMoves_desc">{t('filter.sortOptions.numberOfMoves_desc')}</option>
              <option value="numberOfMoves_asc">{t('filter.sortOptions.numberOfMoves_asc')}</option>
            </select>
          </div>
        </div>
        <div className="flex justify-between lg:justify-end gap-4 mt-4">
          <Button
            variant="secondary"
            size="sm"
            className="min-h-11 lg:hidden"
            aria-expanded={showMore}
            onClick={() => setShowMore(!showMore)}
          >
            {hiddenApplied > 0 ? `${t('filter.moreFilters')} (${hiddenApplied})` : t('filter.moreFilters')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className={`min-h-11 lg:min-h-0 ${isFiltered ? '' : 'max-lg:hidden'}`}
            icon={<ClearIcon />}
            onClick={handleResetFilters}
          >
            {t('filter.reset')}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default FilterBar;
