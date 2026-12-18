import { motion, useReducedMotion } from 'framer-motion';
import { PackageOpen, Plus, RefreshCw, SearchX, X } from 'lucide-react';
import './InventoryEmptyState.css';

export default function InventoryEmptyState({ search, filtered, onClear, onAdd, onRetry, error }) {
  const reduced = useReducedMotion();
  const searching = Boolean(search || filtered);
  const Icon = searching && !error ? SearchX : PackageOpen;
  const Action = error ? RefreshCw : searching ? X : onAdd ? Plus : RefreshCw;
  const clearLabel = search && filtered ? 'Clear search and filters' : filtered ? 'Clear filters' : 'Clear search';
  const title = error ? 'Unable to load inventory' : searching ? 'No matching items' : 'No items yet';
  const message = error || (search
    ? `No results for ?${search}?. Try another item name or ledger folio.`
    : filtered ? 'Clear your filters to see all items.'
      : onAdd ? 'Add your first item to start tracking stock in the catalog.'
        : 'Items will appear here once your administrator adds them to the catalog.');

  return (
    <motion.section
      className="inventory-empty"
      role={error ? 'alert' : 'status'}
      initial={{ opacity: 0, y: reduced ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.28, ease: 'easeOut' }}
    >
      <span className="inventory-empty-icon"><Icon size={44} strokeWidth={1.6} aria-hidden="true" /></span>
      <h2>{title}</h2>
      <p>{message}</p>
      <button type="button" onClick={error ? onRetry : searching ? onClear : onAdd || onRetry}>
        <Action size={18} aria-hidden="true" />
        {error ? 'Try again' : searching ? clearLabel : onAdd ? 'Add Item' : 'Refresh'}
      </button>
    </motion.section>
  );
}
