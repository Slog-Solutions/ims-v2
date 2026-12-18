import fetchAllItems from '../api/fetchAllItems.js';
import usePagination from '../components/common/usePagination.jsx';
import { createPortal } from 'react-dom';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from 'framer-motion';
import {
  BookOpen,
  CalendarDays,
  Check,
  Pencil,
  ChevronDown,
  FileText,
  Filter,
  Grid2X2,
  Layers,
  List,
  MoreVertical,
  Package,
  Plus,
  Ruler,
  Search,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react';
import api from '../api/api.js';
import ImageLightbox from '../components/common/ImageLightbox.jsx';
import InventoryEmptyState from './InventoryEmptyState.jsx';
import useItemEditor from './useItemEditor.jsx';
import { ITEM_UNITS, USER_ROLES } from '../utils/constants.js';
import { snappy, soft, staggerBase } from '../motion/tokens.ts';
import './ItemsCatalog.css';

const reducedTransition = { duration: 0.18 };
const EMPTY_ITEMS = [];

const glide = { duration: 0.38, ease: [0.22, 1, 0.36, 1] };
const unitOptions = [['All', 'All Units'], ...Object.values(ITEM_UNITS).map(unit => [unit, unit])];
const minimumOptions = [['all', 'Min stock'], ['set', 'Above zero'], ['zero', 'Zero only']];
const photoOptions = [['all', 'All Images'], ['with', 'With photos'], ['none', 'No photos']];
const statusOptions = [['all', 'All Status'], ['in', 'In Stock'], ['low', 'Low Stock'], ['out', 'Out of Stock']];
const sortOptions = [['newest', 'Newest'], ['name', 'Name A-Z'], ['min-stock', 'Min stock high-low'], ['available', 'Available high-low']];

function StockBadge({ item }) {
  const qty = item.availableStock;
  if (qty == null) return <span className="catalog-stock">Stock &mdash;</span>;
  const low = qty < item.minStockLevel;
  return (
    <span className={`catalog-stock${low || qty <= 0 ? ' is-low' : ''}`}>
      {qty <= 0 ? 'Out of stock' : low ? 'Low stock' : 'In stock'} <strong>({qty})</strong>
    </span>
  );
}

function CatalogDropdown({ label, options, value, onChange, sort = false }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const menu = useRef(null);
  const reduceMotion = useReducedMotion();
  const selected = options.find(([id]) => id === value)?.[1];

  useEffect(() => {
    if (open) menu.current?.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };

  return (
    <div
      className={`catalog-dropdown${sort ? ' is-sort' : ''}${!sort && value !== options[0][0] ? ' is-filtered' : ''}`}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          close();
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        if (!open) return setOpen(true);
        const buttons = Array.from(menu.current.querySelectorAll('button'));
        const index = buttons.indexOf(document.activeElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }}
    >
      <button ref={trigger} type="button" aria-label={label + ', ' + selected} aria-haspopup="menu"
        aria-expanded={open} onClick={() => setOpen(current => !current)}>
        {sort && <span>Sort by</span>}{selected}
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: reduceMotion ? 0 : 0.16 }}>
          <ChevronDown size={sort ? 18 : 15} />
        </motion.span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div ref={menu} role="menu" aria-label={label}
            initial={{ opacity: 0, y: reduceMotion ? 0 : -8 }}
            animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduceMotion ? 0 : -4 }}
            transition={{ ...glide, duration: 0.18 }}>
            {options.map(([id, text]) => (
              <button type="button" key={id} role="menuitemradio" aria-checked={value === id}
                tabIndex={-1} onClick={() => { onChange(id); close(); }}>
                {text}{value === id && <Check size={15} />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const RollingCount = ({ value, reduceMotion }) => (
  <span className="catalog-count" aria-live="polite">
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={value}
        initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduceMotion ? 0 : -10 }}
        transition={reduceMotion ? reducedTransition : snappy}
      >
        {value}
      </motion.span>
    </AnimatePresence>
  </span>
);

const ItemPlaceholder = ({ name }) => {
  const initials = String(name || 'Item')
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  return (
    <div className="catalog-placeholder" aria-label={`${name} image unavailable`}>
      <Package size={40} strokeWidth={1.6} aria-hidden="true" />
      <span>{initials}</span>
    </div>
  );
};

const CatalogHeader = ({ onNewItem, reduceMotion }) => {
  const today = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  return (
    <motion.header
      className="dashboard-page-heading catalog-header"
      initial={{ opacity: 0, y: reduceMotion ? 0 : 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: 'easeOut' }}
    >
      <div>
        <h1 className="dashboard-title">Items Catalog</h1>
        <p className="dashboard-subtitle">Manage your store ledger items and availability</p>
      </div>
      <div className="catalog-header-actions">
        <span className="catalog-date-pill">
          <CalendarDays size={16} aria-hidden="true" />
          {today}
        </span>
        {onNewItem && <button type="button" className="catalog-primary-button" onClick={onNewItem}>
          <Plus size={17} aria-hidden="true" />
          New Item
        </button>}
      </div>
    </motion.header>
  );
};

const CatalogFilters = ({
  unit,
  status,
  onStatusChange,
  onUnitChange,
  minimum,
  onMinimumChange,
  photos,
  onPhotosChange,
  describedOnly,
  onDescribedOnlyChange,
  onClear,
  hasFilters,
  reduceMotion,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const popoverRef = useRef(null);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const handlePointerDown = (event) => {
      if (!popoverRef.current?.contains(event.target)) setMoreOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMoreOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreOpen]);

  return (
    <motion.div
      className="catalog-filter-row"
      initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: staggerBase, duration: 0.28 }}
    >
      <CatalogDropdown label="Stock status" value={status} options={statusOptions} onChange={onStatusChange} />
      <CatalogDropdown label="Unit of issue" value={unit} options={unitOptions} onChange={onUnitChange} />
      <CatalogDropdown label="Minimum stock" value={minimum} options={minimumOptions} onChange={onMinimumChange} />

      <CatalogDropdown label="Item images" value={photos} options={photoOptions} onChange={onPhotosChange} />

      <div className="catalog-filter-popover-wrap" ref={popoverRef}>
        <button
          type="button"
          className={`catalog-more-button${moreOpen ? ' is-open' : ''}`}
          onClick={() => setMoreOpen((open) => !open)}
          aria-expanded={moreOpen}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          More Filters
          {hasFilters && <span className="catalog-filter-dot" aria-label="Filters active" />}
        </button>
        <AnimatePresence>
          {moreOpen && (
            <motion.div
              className="catalog-filter-popover"
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.95, y: reduceMotion ? 0 : -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.97, y: reduceMotion ? 0 : -4 }}
              transition={{ duration: 0.16 }}
            >
              <div className="catalog-popover-heading">
                <Filter size={15} aria-hidden="true" />
                <span>More filters</span>
              </div>
              <label className="catalog-checkbox-row">
                <input
                  type="checkbox"
                  checked={describedOnly}
                  onChange={(event) => onDescribedOnlyChange(event.target.checked)}
                />
                <span>Only items with descriptions</span>
              </label>
              <button
                type="button"
                className="catalog-clear-filters"
                onClick={() => {
                  onClear();
                  setMoreOpen(false);
                }}
              >
                Clear filters
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

const CatalogTabs = ({
  activeTab,
  onTabChange,
  tabs,
  searchOpen,
  search,
  onSearchToggle,
  onSearchChange,
  onSearchClear,
  sort,
  onSortChange,
  view,
  onViewChange,
  reduceMotion,
}) => {
  const searchRef = useRef(null);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);


  return (
    <motion.section
      className="catalog-toolbar"
      initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: staggerBase * 2, duration: 0.28 }}
      aria-label="Catalog tabs and sorting"
    >
      <div className="catalog-tabs" role="tablist" aria-label="Catalog item views">
        {tabs.map((tab) => (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            disabled={tab.count === null}
            className={`catalog-tab${activeTab === tab.id ? ' is-active' : ''}`}
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
          >
            <span>{tab.label}</span>
            <span className="catalog-tab-count">
              (<RollingCount value={tab.count ?? '\u2014'} reduceMotion={reduceMotion} />)
            </span>
            {activeTab === tab.id && (reduceMotion ? (
              <span className="catalog-tab-underline" />
            ) : (
              <motion.span
                className="catalog-tab-underline"
                layoutId="catalog-active-tab"
                transition={snappy}
              />
            ))}
          </button>
        ))}
      </div>

      <div className="catalog-toolbar-actions">
        <div className={`catalog-search-control${searchOpen ? ' is-open' : ''}`}>
          <motion.div
            className="catalog-search-field"
            initial={false}
            inert={!searchOpen}
            animate={{ opacity: searchOpen ? 1 : 0 }}
            transition={reduceMotion ? reducedTransition : snappy}
          >
            <input
              ref={searchRef}
              type="search"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Name or ledger folio"
              aria-label="Search by item name or ledger folio"
              tabIndex={searchOpen ? 0 : -1}
            />
            {search && (
              <button type="button" onClick={onSearchClear} aria-label="Clear search">
                <X size={15} />
              </button>
            )}
          </motion.div>
          <button
            type="button"
            className="catalog-icon-button"
            onClick={onSearchToggle}
            aria-label={searchOpen ? 'Close search' : 'Open search'}
            aria-expanded={searchOpen}
          >
            {searchOpen ? <X size={20} /> : <Search size={21} />}
          </button>
        </div>

        <CatalogDropdown label="Sort by" sort options={sortOptions} value={sort} onChange={onSortChange} />

        <div className="catalog-view-toggle" role="group" aria-label="Catalog layout">
          <button
            type="button"
            className={view === 'grid' ? 'is-active' : ''}
            aria-label="Grid view"
            aria-pressed={view === 'grid'}
            onClick={() => onViewChange('grid')}
          >
            <Grid2X2 size={20} />
          </button>
          <button
            type="button"
            className={view === 'list' ? 'is-active' : ''}
            aria-label="List view"
            aria-pressed={view === 'list'}
            onClick={() => onViewChange('list')}
          >
            <List size={21} />
          </button>
        </div>
      </div>
    </motion.section>
  );
};

const ItemCard = forwardRef(function ItemCard({
  item,
  index,
  arriving,
  selected,
  onSelect,
  onManage,
  onEdit,
  reduceMotion,
  listView,
}, ref) {
  const [menuOpen, setMenuOpen] = useState(false);
  const image = item.images?.[0]?.url;
  const cardRef = useRef(null);
  useImperativeHandle(ref, () => cardRef.current, []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeMenu = (event) => {
      if (!cardRef.current?.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeMenu);
    return () => document.removeEventListener('pointerdown', closeMenu);
  }, [menuOpen]);

  const desktopOffset = listView ? 0 : Math.min(200, window.innerWidth * 0.14);
  const cardVariants = reduceMotion
    ? {
      hidden: { opacity: 0 },
      visible: { opacity: 1 },
    }
    : {
      hidden: { opacity: 0, y: 14, scale: 0.985 },
      visible: { opacity: 1, y: 0, scale: 1 },
    };

  return (
    <motion.article
      ref={cardRef}
      className={`catalog-item-card${selected ? ' is-selected' : ''}${listView ? ' is-list' : ''}`}
      layout={!reduceMotion}
      variants={cardVariants}
      initial={arriving && !reduceMotion ? { x: desktopOffset, y: -105, rotate: -5, opacity: 0, scale: 1.04 } : 'hidden'}
      animate={arriving && !reduceMotion ? {
        x: [desktopOffset, desktopOffset * 0.75, 0], y: [-105, -12, 0], rotate: [-5, -2, 0],
        opacity: [0, 1, 1], scale: [1.04, 1.03, 1],
      } : 'visible'}
      style={arriving ? { zIndex: 6 } : undefined}
      exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.97, transition: { duration: 0.15 } }}
      transition={{
        ...(reduceMotion ? reducedTransition : glide),
        delay: reduceMotion ? 0 : arriving ? 0.12 : Math.min(index, 7) * 0.065,
        ...(arriving && !reduceMotion ? {
          duration: 0.62, times: [0, 0.42, 1], ease: ['easeOut', [0.22, 1, 0.36, 1]],
        } : {}),
        layout: reduceMotion ? reducedTransition : glide,
      }}
      whileHover={reduceMotion ? undefined : { y: -4, transition: snappy }}
      whileTap={reduceMotion ? undefined : { scale: 0.98, transition: snappy }}
      onClick={() => onSelect(item)}
      onKeyDown={(event) => {
        if (menuOpen && event.key === 'Escape') {
          event.stopPropagation();
          setMenuOpen(false);
        }
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onSelect(item);
        }
      }}
      tabIndex={0}
      aria-label={`View details for ${item.nomenclature}`}
    >
      {selected && (reduceMotion ? (
        <span className="catalog-selection-ring" aria-hidden="true" />
      ) : (
        <motion.span
          className="catalog-selection-ring"
          layoutId="catalog-selected-ring"
          transition={snappy}
          aria-hidden="true"
        />
      ))}
      <div className="catalog-card-topline">
        <span className="catalog-unit-badge">
          {item.unitOfIssue}
        </span>
        <button
          type="button"
          className={`catalog-card-menu-trigger${menuOpen ? ' is-open' : ''}`}
          onClick={(event) => {
            event.stopPropagation();
            setMenuOpen((open) => !open);
          }}
          aria-label={`Actions for ${item.nomenclature}`}
          aria-expanded={menuOpen}
        >
          <MoreVertical size={19} />
        </button>
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              className="catalog-card-menu"
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.95, y: reduceMotion ? 0 : -3 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.97, y: reduceMotion ? 0 : -3 }}
              transition={{ duration: 0.14 }}
              onClick={(event) => event.stopPropagation()}
            >
              <button type="button" onClick={() => { setMenuOpen(false); onSelect(item); }}>
                <Package size={14} /> View Details
              </button>
              {onEdit && (
                <button type="button" onClick={() => { setMenuOpen(false); onEdit(item); }}>
                  <Pencil size={14} /> Edit Item
                </button>
              )}
              <button type="button" onClick={() => { setMenuOpen(false); onManage(item); }}>
                <BookOpen size={14} /> Open Item Master
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="catalog-card-media">
        {image ? (
          <motion.img
            src={image}
            alt={item.nomenclature}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <ItemPlaceholder name={item.nomenclature} />
        )}
      </div>

      <div className="catalog-card-content">
        <h2 title={item.nomenclature}>{item.nomenclature}</h2>
        <div className="catalog-card-meta catalog-card-folio">
          <Tag size={16} aria-hidden="true" />
          <span title={item.ledgerFolio}>
            <span className="visually-hidden">Ledger folio number </span>
            {item.ledgerFolio}
          </span>
        </div>
        <div className="catalog-card-meta catalog-min-stock">
          <Layers size={16} aria-hidden="true" />
          <span>
            Minimum Stock&nbsp;<strong>{Math.max(0, Number(item.minStockLevel) || 0)}</strong>
          </span>
        </div>
      </div>
    </motion.article>
  );
});

const AccordionSection = ({ id, title, subtitle, icon: Icon, open, onToggle, children, reduceMotion }) => (
  <section className="catalog-accordion-section">
    <button
      type="button"
      className="catalog-accordion-trigger"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={`catalog-accordion-${id}`}
    >
      <span className="catalog-accordion-icon"><Icon size={17} aria-hidden="true" /></span>
      <span className="catalog-accordion-copy">
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </span>
      <motion.span
        className="catalog-accordion-chevron"
        animate={{ rotate: open && !reduceMotion ? 180 : 0 }}
        transition={reduceMotion ? reducedTransition : snappy}
      >
        <ChevronDown size={16} aria-hidden="true" />
      </motion.span>
    </button>
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id={`catalog-accordion-${id}`}
          className="catalog-accordion-content"
          initial={{ y: reduceMotion ? 0 : -5, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={reducedTransition}
        >
          <div>{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  </section>
);

const ItemDetailsPanel = ({ item, onClose, onManage, onEdit, editing, reduceMotion }) => {
  const [activeImage, setActiveImage] = useState(0);
  const [openSection, setOpenSection] = useState('');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const images = item.images || [];
  const description = String(item.description || '').trim();

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape' && !lightboxOpen && !editing && !event.defaultPrevented) onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [lightboxOpen, editing, onClose]);

  return (
    <motion.div className="catalog-panel-content"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
      <div className="catalog-details-heading">
        <h2 className="dashboard-table-title">Item Details</h2>
        <button type="button" onClick={onClose} aria-label="Close item details">
          <X size={18} />
        </button>
      </div>

      <div className="catalog-detail-product">
        <div className="catalog-detail-title-row">
          <div>
            <h3>{item.nomenclature}</h3>
            <span className="catalog-detail-folio"><Tag size={12} /> {item.ledgerFolio}</span>
          </div>
          <StockBadge item={item} />
        </div>

        <button
          type="button"
          className="catalog-detail-image"
          onClick={() => images.length > 0 && setLightboxOpen(true)}
          aria-label={images.length > 0 ? 'Open item photo gallery' : undefined}
          disabled={images.length === 0}
        >
          <AnimatePresence initial={false}>
            {images[activeImage]?.url ? (
              <motion.img
                key={images[activeImage].url}
                loading="lazy"
                src={images[activeImage].url}
                alt={item.nomenclature}
                initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              />
            ) : (
              <motion.div
                key="catalog-detail-placeholder"
                className="catalog-detail-placeholder"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <ItemPlaceholder name={item.nomenclature} />
              </motion.div>
            )}
          </AnimatePresence>
        </button>

        {images.length > 0 && (
          <div className="catalog-thumbnails" aria-label="Item photos">
            {images.map((image, index) => (
              <button
                type="button"
                key={`${image.url}-${index}`}
                className={index === activeImage ? 'is-active' : ''}
                onClick={() => setActiveImage(index)}
                aria-label={`Show photo ${index + 1}`}
                aria-pressed={index === activeImage}
              >
                <motion.img
                  loading="lazy"
                  src={image.url}
                  alt=""
                  initial={false}
                  animate={{ opacity: index === activeImage ? 1 : 0.72 }}
                  transition={reduceMotion ? reducedTransition : soft}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="catalog-detail-stats">
        <div>
          <span className="catalog-stat-icon"><Ruler size={16} /></span>
          <span><small>Unit</small><strong>{item.unitOfIssue}</strong></span>
        </div>
        <div>
          <span className="catalog-stat-icon"><Layers size={16} /></span>
          <span><small>Min Stock</small><strong>{Math.max(0, Number(item.minStockLevel) || 0)}</strong></span>
        </div>
        <div>
          <span className="catalog-stat-icon"><Package size={16} /></span>
          <span><small>Available</small><strong>{item.availableStock ?? '\u2014'}</strong></span>
        </div>
      </div>

      <div className="catalog-accordions">
        {description && (
          <AccordionSection
            id="description"
            title="Description"
            subtitle="Full item description"
            icon={FileText}
            open={openSection === 'description'}
            onToggle={() => setOpenSection((current) => current === 'description' ? '' : 'description')}
            reduceMotion={reduceMotion}
          >
            <p>{description}</p>
          </AccordionSection>
        )}
        <AccordionSection
          id="ledger"
          title="Ledger Info"
          subtitle="Folio and unit"
          icon={BookOpen}
          open={openSection === 'ledger'}
          onToggle={() => setOpenSection((current) => current === 'ledger' ? '' : 'ledger')}
          reduceMotion={reduceMotion}
        >
          <dl className="catalog-detail-definition-list">
            <div><dt>Ledger folio</dt><dd>{item.ledgerFolio}</dd></div>
            <div><dt>Unit of issue</dt><dd>{item.unitOfIssue}</dd></div>
          </dl>
        </AccordionSection>
        <AccordionSection
          id="stock"
          title="Stock"
          subtitle="Available and minimum levels"
          icon={Layers}
          open={openSection === 'stock'}
          onToggle={() => setOpenSection((current) => current === 'stock' ? '' : 'stock')}
          reduceMotion={reduceMotion}
        >
          <dl className="catalog-detail-definition-list">
            <div><dt>Available stock</dt><dd>{item.availableStock ?? '\u2014'} {item.unitOfIssue}</dd></div>
            <div><dt>Minimum stock</dt><dd>{Math.max(0, Number(item.minStockLevel) || 0)} {item.unitOfIssue}</dd></div>
          </dl>
        </AccordionSection>
      </div>

      <div className="catalog-detail-actions">
        <button type="button" className="catalog-primary-button" onClick={() => (onEdit || onManage)(item)}>
          {onEdit ? <><Pencil size={15} /> Edit Item</> : <><BookOpen size={15} /> Open Item Master</>}
        </button>
      </div>

      <ImageLightbox
        isOpen={lightboxOpen}
        images={images}
        initialIndex={activeImage}
        title={item.nomenclature}
        subtitle={item.ledgerFolio}
        onClose={() => setLightboxOpen(false)}
      />
    </motion.div>
  );
};

function DetailsLayer({ desktop, children }) {
  return desktop ? children : createPortal(children, document.body);
}

const ItemsCatalog = () => {
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [unitFilter, setUnitFilter] = useState('All');
  const [minimum, setMinimum] = useState('all');
  const [photos, setPhotos] = useState('all');
  const [describedOnly, setDescribedOnly] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const [sort, setSort] = useState('newest');
  const [view, setView] = useState('grid');
  // Undefined follows the initial desktop preview. Null means explicitly dismissed.
  const [selection, setSelectedItem] = useState();
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1150px)').matches);
  const [arrivingId, setArrivingId] = useState(null);
  const gridRef = useRef(null);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1150px)');
    const update = () => setDesktop(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!arrivingId) return;
    gridRef.current?.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'instant' : 'smooth' });
    const timer = window.setTimeout(() => setArrivingId(null), 900);
    return () => window.clearTimeout(timer);
  }, [arrivingId, reduceMotion]);
  const [notice, setNotice] = useState('');
  const client = useQueryClient();
  const isMaster = user?.role === USER_ROLES.MASTER;
  const { editor, modalOpen, handleOpenAdd, handleOpenEdit } = useItemEditor((saved, created) => {
    setSelectedItem(created && !desktop ? null : saved);
    if (created) {
      setArrivingId(saved._id);
      setDebouncedSearch('');
      client.setQueryData(['catalog-items', user._id, user.role, ''], previous =>
        previous && [saved, ...previous.filter(item => item._id !== saved._id)]
      );
      clearFilters();
      setSort('newest');
      setSearch('');
    }
    setNotice(created ? saved.nomenclature + ' added to the catalog' : 'Item updated');
    client.invalidateQueries({ queryKey: ['catalog-items'] });
    client.invalidateQueries({ queryKey: ['catalog-stock'] });
    client.invalidateQueries({ queryKey: ['register', user?._id, user?.role, '/items'] });
  }, { catalog: true });
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedSearch(search), 350);
    return () => window.clearTimeout(timeoutId);
  }, [search]);

  const {
    data: catalogData,
    isPending: loading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['catalog-items', user?._id, user?.role, debouncedSearch],
    enabled: Boolean(user?._id),
    queryFn: ({ signal }) => fetchAllItems(debouncedSearch, signal),
    placeholderData: (previousData, previousQuery) => (
      previousQuery?.queryKey[1] === user?._id && previousQuery?.queryKey[2] === user?.role
        ? previousData
        : undefined
    ),
    staleTime: 30_000,
    retry: 1,
  });

  const stock = useQuery({
    queryKey: ['catalog-stock', user?._id, user?.role],
    enabled: Boolean(user?._id),
    staleTime: 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const path = isMaster ? '/reports/consolidated' : '/reports/inventory/' + user._id;
      const { data } = await api.get(path, { signal, timeout: 60000 });
      const rows = isMaster ? data.data.report : data.data.inventory;
      return new Map(rows.map(row => [row.item._id, isMaster ? row.totalQty : row.balance]));
    },
  });
  const balances = stock.data;
  const items = useMemo(() => (catalogData ?? EMPTY_ITEMS).map(item => ({
    ...item, availableStock: balances?.get(item._id),
  })), [catalogData, balances]);
  const previewItem = selection === undefined
    ? desktop && (items.find(item => item.images?.length) ?? items[0])
    : selection && (items.find(item => item._id === selection._id) ?? {
      ...selection, availableStock: balances?.get(selection._id),
    });
  const hasFilters = unitFilter !== 'All' || photos !== 'all' || describedOnly || minimum !== 'all';
  const filteredItems = useMemo(() => items.filter((item) => (
    (unitFilter === 'All' || item.unitOfIssue === unitFilter)
    && (photos === 'all' || (photos === 'with') === Boolean(item.images?.length))
    && (!describedOnly || item.description?.trim())
    && (minimum !== 'set' || Number(item.minStockLevel) > 0)
    && (minimum !== 'zero' || Number(item.minStockLevel) === 0)
  )), [items, unitFilter, photos, describedOnly, minimum]);
  const groups = useMemo(() => ({
    all: filteredItems,
    in: filteredItems.filter(item => item.availableStock > 0),
    low: filteredItems.filter(item => item.availableStock != null && item.availableStock < item.minStockLevel),
    out: filteredItems.filter(item => item.availableStock === 0),
  }), [filteredItems]);

  const tabs = [
    { id: 'all', label: 'All Items', count: groups.all.length },
    { id: 'in', label: 'In Stock', count: balances ? groups.in.length : null },
    { id: 'low', label: 'Low Stock', count: balances ? groups.low.length : null },
    ...(activeTab === 'out' ? [{ id: 'out', label: 'Out of Stock', count: balances ? groups.out.length : null }] : []),
  ];
  const visibleItems = useMemo(() => {
    return [...groups[activeTab]].sort((a, b) => {
      if (sort === 'available') return (b.availableStock ?? -1) - (a.availableStock ?? -1);
      if (sort === 'name') return String(a.nomenclature).localeCompare(String(b.nomenclature));
      if (sort === 'min-stock') return (Number(b.minStockLevel) || 0) - (Number(a.minStockLevel) || 0);
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }, [groups, activeTab, sort]);

  const catalogPage = usePagination(visibleItems, JSON.stringify([debouncedSearch, unitFilter, photos, describedOnly, minimum, activeTab, sort]));
  const selectedItem = visibleItems.length ? previewItem : null;
  const stockUnavailable = stock.isError && !balances && activeTab !== 'all';
  const selectItem = useCallback((item) => {
    setSelectedItem(item);
  }, []);

  const openItemMaster = useCallback(() => {
    navigate('/items');
  }, [navigate]);

  function clearFilters() {
    setActiveTab('all');
    setUnitFilter('All');
    setPhotos('all');
    setDescribedOnly(false);
    setMinimum('all');
  }

  return (
    <LayoutGroup id="catalog-redesign">
      <div className="catalog-page">
        <div className="catalog-shell">
          <CatalogHeader onNewItem={isMaster ? handleOpenAdd : null} reduceMotion={reduceMotion} />

          <div className={`catalog-body${selectedItem ? ' has-selection' : ''}`}>
            <section ref={gridRef} className="catalog-results-column" aria-label="Catalog items">
              <CatalogFilters
                unit={unitFilter}
                status={activeTab}
                onStatusChange={setActiveTab}
                onUnitChange={setUnitFilter}
                minimum={minimum}
                onMinimumChange={setMinimum}
                photos={photos}
                onPhotosChange={setPhotos}
                describedOnly={describedOnly}
                onDescribedOnlyChange={setDescribedOnly}
                onClear={clearFilters}
                hasFilters={hasFilters || activeTab !== 'all'}
                reduceMotion={reduceMotion}
              />

              <div className="catalog-results">
                <CatalogTabs
                  activeTab={activeTab}
                  onTabChange={setActiveTab}
                  tabs={tabs}
                  searchOpen={searchOpen}
                  search={search}
                  onSearchToggle={() => {
                    if (searchOpen) setSearch('');
                    setSearchOpen((open) => !open);
                  }}
                  onSearchChange={setSearch}
                  onSearchClear={() => setSearch('')}
                  sort={sort}
                  onSortChange={setSort}
                  view={view}
                  onViewChange={setView}
                  reduceMotion={reduceMotion}
                />

                {stock.isError && !stockUnavailable && (
                  <div className="catalog-stock-error" role="status">
                    {balances ? 'Stock could not be refreshed.' : 'Stock is unavailable.'}
                    <button type="button" onClick={() => stock.refetch()}>Retry</button>
                  </div>
                )}
                <AnimatePresence mode="wait" initial={false}>
                  {loading || (stock.isPending && activeTab !== 'all') ? (
                    <motion.div
                      key="catalog-loading"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={reduceMotion ? reducedTransition : { duration: 0.2 }}
                    >
                      <div className={`catalog-grid${view === 'list' ? ' is-list' : ''}`} aria-label="Loading items">
                        {Array.from({ length: 10 }, (_, index) => (
                          <div className="catalog-skeleton-card" key={index} aria-hidden="true">
                            <div className="catalog-skeleton-image" />
                            <div className="catalog-skeleton-line" />
                            <div className="catalog-skeleton-line short" />
                            <div className="catalog-skeleton-line footer" />
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="catalog-content"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={reduceMotion ? reducedTransition : { duration: 0.2 }}
                    >
                      {(isError && !catalogData) || stockUnavailable ? (
                        <InventoryEmptyState
                          error={stockUnavailable
                            ? 'Stock balances are unavailable. Try loading them again.'
                            : error?.response?.data?.message || 'The item list could not be loaded. Please try again.'}
                          onRetry={() => stockUnavailable ? stock.refetch() : refetch()}
                        />
                      ) : (
                        <>
                          <AnimatePresence mode="wait">
                            <motion.div
                              key={JSON.stringify([unitFilter, minimum, photos, describedOnly, activeTab])}
                              exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
                              transition={{ duration: reduceMotion ? 0.1 : 0.22, ease: 'easeInOut' }}
                            >
                              {visibleItems.length === 0 ? (
                                <InventoryEmptyState
                                  search={debouncedSearch}
                                  filtered={hasFilters || activeTab !== 'all'}
                                  onClear={() => {
                                    setSearch('');
                                    setDebouncedSearch('');
                                    clearFilters();
                                  }}
                                  onAdd={isMaster ? handleOpenAdd : null}
                                  onRetry={() => refetch()}
                                />
                              ) : (
                                <motion.div
                                  className={`catalog-grid${view === 'list' ? ' is-list' : ''}`}
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  transition={{ duration: 0.14 }}
                                >
                                  <AnimatePresence mode="popLayout">
                                    {catalogPage.rows.map((item, index) => (
                                      <ItemCard
                                        key={item._id}
                                        item={item}
                                        index={index}
                                        arriving={arrivingId === item._id}
                                        selected={selectedItem?._id === item._id}
                                        onSelect={selectItem}
                                        onManage={openItemMaster}
                                        onEdit={isMaster ? handleOpenEdit : null}
                                        reduceMotion={reduceMotion}
                                        listView={view === 'list'}
                                      />
                                    ))}
                                  </AnimatePresence>
                                </motion.div>
                              )}
                              {catalogPage.controls}
                            </motion.div>
                          </AnimatePresence>
                        </>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </section>

            <DetailsLayer desktop={desktop}>
              <AnimatePresence>
                {selectedItem && (
                  <motion.button
                    type="button"
                    key="catalog-drawer-backdrop"
                    className="catalog-drawer-backdrop"
                    aria-label="Close item details"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={reduceMotion ? reducedTransition : { duration: 0.18 }}
                    onClick={() => setSelectedItem(null)}
                  />
                )}
              </AnimatePresence>
              <AnimatePresence>
                {selectedItem && (
                  <motion.aside
                    className="catalog-details-panel"
                    aria-label="Item details"
                    initial={{ opacity: 0, x: reduceMotion ? 0 : '75%' }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: reduceMotion ? 0 : '75%', transition: { duration: 0.23 } }}
                    transition={reduceMotion ? reducedTransition : glide}
                  >
                    <ItemDetailsPanel
                      key={selectedItem._id + selectedItem.updatedAt}
                      item={selectedItem}
                      editing={modalOpen}
                      onClose={() => setSelectedItem(null)}
                      onManage={openItemMaster}
                      onEdit={isMaster ? handleOpenEdit : null}
                      reduceMotion={reduceMotion}
                    />
                  </motion.aside>
                )}
              </AnimatePresence>
            </DetailsLayer>
          </div>
        </div>
      </div>
      {isMaster && editor}
      <AnimatePresence>
        {notice && !modalOpen && (
          <motion.div className="catalog-notice" role="status"
            initial={{ opacity: 0, y: reduceMotion ? 0 : -10 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }} transition={{ ...glide, delay: arrivingId && !reduceMotion ? 0.65 : 0 }}>
            <Check size={16} /> {notice}
          </motion.div>
        )}
      </AnimatePresence>
    </LayoutGroup>
  );
};

export default ItemsCatalog;
