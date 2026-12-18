import { useRegisterPage } from '../components/common/usePagination.jsx';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import InventoryEmptyState from './InventoryEmptyState.jsx';
import useItemEditor from './useItemEditor.jsx';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { Search, Plus, Edit2, Trash2, Package } from 'lucide-react';
import api from '../api/api.js';
import ImageLightbox from '../components/common/ImageLightbox.jsx';

const NomenclatureMaster = () => {
  const { user } = useSelector((state) => state.auth);
  const isMaster = user?.role === 'master';

  const [search, setSearch] = useState('');
  const [galleryItem, setGalleryItem] = useState(null);
  const [galleryIndex, setGalleryIndex] = useState(0);

  const client = useQueryClient();
  const { rows: items, controls, loading, isError, refetch } = useRegisterPage(user, '/items', 'items', { search });

  const fetchItems = () => {
    client.invalidateQueries({ queryKey: ['catalog-items'] });
    client.invalidateQueries({ queryKey: ['catalog-stock'] });
    refetch();
  };

  const { editor, handleOpenAdd, handleOpenEdit } = useItemEditor(fetchItems);

  const handleDelete = async (itemId) => {
    if (!window.confirm('Are you sure you want to delete this Nomenclature Item?')) return;
    try {
      const res = await api.delete(`/items/${itemId}`);
      if (res.data.success) {
        fetchItems();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete nomenclature item');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="container-fluid py-3"
    >
      {/* Header section */}
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <div>
          <h1 className="page-title gradient-text mb-1">Central Nomenclature Master</h1>
          <p className="page-subtitle mb-0">Official military store ledger cards, stock catalogs, and unit definitions</p>
        </div>
        {isMaster && (
          <button onClick={handleOpenAdd} className="btn btn-primary-farm press-scale">
            <Plus size={16} /> Add Catalog Item
          </button>
        )}
      </div>

      {/* Search and Filters */}
      <div className="card-farm p-3 mb-4">
        <div className="position-relative">
          <Search className="position-absolute text-muted" size={18} style={{ left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            placeholder="Search nomenclature catalog by item name or ledger folio number..."
            className="form-control ps-5"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Items Table */}
      <div className="card-farm glass-panel p-4">
        {loading ? (
          <div>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="d-flex gap-3 py-3 align-items-center" style={{ borderBottom: '1px solid var(--border-color)' }}>
                <div className="skeleton skeleton-text" style={{ width: '12%', height: 16, marginBottom: 0 }} />
                <div className="skeleton skeleton-text" style={{ width: '28%', height: 16, marginBottom: 0 }} />
                <div className="skeleton skeleton-text" style={{ width: '10%', height: 16, marginBottom: 0 }} />
                <div className="skeleton skeleton-text" style={{ width: '35%', height: 16, marginBottom: 0 }} />
                <div className="skeleton skeleton-text" style={{ width: '8%', height: 16, marginBottom: 0 }} />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <InventoryEmptyState
            search={search}
            error={isError ? 'The item list could not be loaded. Please try again.' : null}
            onClear={() => setSearch('')}
            onAdd={isMaster ? handleOpenAdd : null}
            onRetry={() => refetch()}
          />
        ) : (
          <div className="table-responsive-farm">
            <table className="table table-hover glass-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Ledger Folio No.</th>
                  <th>Nomenclature</th>
                  <th>Unit of Issue</th>
                  <th>Description</th>
                  <th>Min Alert Stock</th>
                  {isMaster && <th className="text-end">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                    <tr key={item._id} className="table-row-interactive">
                      <td>
                        {(item.images && item.images.length > 0) ? (
                          <div
                            onClick={() => {
                              setGalleryItem(item);
                              setGalleryIndex(0);
                            }}
                            style={{ display: 'flex', gap: 4, cursor: 'pointer', alignItems: 'center' }}
                            title={`Click to view all ${item.images.length} photos`}
                          >
                            <img
                              src={item.images[0].url}
                              alt={item.nomenclature}
                              style={{
                                width: 44, height: 44, objectFit: 'cover',
                                borderRadius: 8, border: '2px solid var(--border-color)',
                                boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
                                transition: 'transform 0.18s, border-color 0.18s',
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.transform = 'scale(1.08)';
                                e.currentTarget.style.borderColor = '#22c55e';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'scale(1)';
                                e.currentTarget.style.borderColor = 'var(--border-color)';
                              }}
                            />
                            {item.images.length > 1 && (
                              <div
                                style={{
                                  width: 44, height: 44, borderRadius: 8,
                                  background: 'var(--primary-green-subtle)',
                                  border: '2px solid var(--border-color)',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--primary-green)',
                                  transition: 'background 0.18s',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(34, 197, 94, 0.25)')}
                                onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--primary-green-subtle)')}
                              >
                                +{item.images.length - 1}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div style={{
                            width: 44, height: 44, borderRadius: 8,
                            background: 'var(--bg-card)',
                            border: '2px dashed var(--border-color)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.5,
                          }}>
                            <Package size={18} />
                          </div>
                        )}
                      </td>
                      <td><span className="badge bg-dark font-mono px-2.5 py-1">{item.ledgerFolio}</span></td>
                      <td><span className="fw-semibold text-success">{item.nomenclature}</span></td>
                      <td><span className="badge bg-light text-dark">{item.unitOfIssue}</span></td>
                      <td className="text-muted" style={{ maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.description || 'No description provided'}
                      </td>
                      <td>
                        <span className="fw-bold">{item.minStockLevel || 0}</span>
                      </td>
                      {isMaster && (
                        <td className="text-end">
                          <button
                            onClick={() => handleOpenEdit(item)}
                            className="btn btn-outline-success btn-sm rounded-3 me-2 border-0 press-scale"
                            style={{ padding: '6px 10px' }}
                            title="Edit"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => handleDelete(item._id)}
                            className="btn btn-outline-danger btn-sm rounded-3 border-0 press-scale"
                            style={{ padding: '6px 10px' }}
                            title="Delete"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      )}
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {controls}
      </div>

      {editor}

      {/* Lightbox for viewing all images of an item */}
      <ImageLightbox
        isOpen={!!galleryItem}
        images={galleryItem?.images || []}
        initialIndex={galleryIndex}
        title={galleryItem?.nomenclature || ''}
        subtitle={galleryItem?.ledgerFolio || ''}
        onClose={() => setGalleryItem(null)}
      />
    </motion.div>
  );
};

export default NomenclatureMaster;
