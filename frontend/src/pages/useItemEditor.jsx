import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, ImagePlus, Camera } from 'lucide-react';
import CatalogImages from './CatalogImages.jsx';
import api from '../api/api.js';
import { ITEM_UNITS } from '../utils/constants.js';

export default function useItemEditor(onSaved, { catalog = false } = {}) {
  const reduceMotion = useReducedMotion();
  const [modalOpen, setModalOpen] = useState(false);
  const previewUrls = useRef(new Set());
  useEffect(() => {
    const urls = previewUrls.current;
    return () => {
      urls.forEach(url => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, [modalOpen]);
  const [editingItem, setEditingItem] = useState(null);
  // Form fields
  const [nomenclature, setNomenclature] = useState('');
  const [unitOfIssue, setUnitOfIssue] = useState('Nos');
  const [ledgerFolio, setLedgerFolio] = useState('');
  const [description, setDescription] = useState('');
  const [minStockLevel, setMinStockLevel] = useState(0);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Multi-image state: arrays of { file, preview } for new files + existing URLs from DB
  const [imageFiles, setImageFiles] = useState([]);     // new File objects to upload
  const [imagePreviews, setImagePreviews] = useState([]); // { src, isExisting, publicId? }
  const IMAGE_LIMIT = 5;

  const handleOpenAdd = () => {
    setEditingItem(null);
    setNomenclature('');
    setUnitOfIssue('Nos');
    setLedgerFolio('');
    setDescription('');
    setMinStockLevel(0);
    setFormError('');
    setImageFiles([]);
    setImagePreviews([]);
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setNomenclature(item.nomenclature);
    setUnitOfIssue(item.unitOfIssue);
    setLedgerFolio(item.ledgerFolio);
    setDescription(item.description || '');
    setMinStockLevel(item.minStockLevel || 0);
    setFormError('');
    setImageFiles([]);
    // Populate existing images from DB
    setImagePreviews(
      (item.images || []).map((img) => ({ src: img.url, isExisting: true, publicId: img.publicId }))
    );
    setModalOpen(true);
  };

  const addImageFiles = (newFiles) => {
    const valid = Array.from(newFiles).filter((f) => f.type.startsWith('image/'));
    const remaining = IMAGE_LIMIT - imagePreviews.length;
    if (remaining <= 0) return;
    const toAdd = valid.slice(0, remaining);
    const previews = toAdd.map(file => {
      const src = URL.createObjectURL(file);
      previewUrls.current.add(src);
      return { src, isExisting: false, publicId: null };
    });
    setImageFiles((prev) => [...prev, ...toAdd]);
    setImagePreviews((prev) => [
      ...prev,
      ...previews,
    ]);
  };

  const handleImageChange = (e) => {
    if (e.target.files) addImageFiles(e.target.files);
    // reset so same file can be picked again
    e.target.value = '';
  };

  const handleRemoveImage = (index) => {
    const preview = imagePreviews[index];
    if (!preview.isExisting) {
      // Count how many new files precede this index
      const newFilesBefore = imagePreviews.slice(0, index).filter((p) => !p.isExisting).length;
      setImageFiles((prev) => prev.filter((_, i) => i !== newFilesBefore));
    }
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    const formData = new FormData();
    formData.append('nomenclature', nomenclature);
    formData.append('unitOfIssue', unitOfIssue);
    formData.append('ledgerFolio', ledgerFolio);
    formData.append('description', description);
    formData.append('minStockLevel', Number(minStockLevel));

    // Append each new image file under the 'images' key
    imageFiles.forEach((file) => formData.append('images', file));

    // When editing, tell backend which existing images were removed
    if (editingItem) {
      const originalPublicIds = (editingItem.images || []).map((img) => img.publicId);
      const keptPublicIds = imagePreviews.filter((p) => p.isExisting).map((p) => p.publicId);
      const removed = originalPublicIds.filter((pid) => !keptPublicIds.includes(pid));
      removed.forEach((pid) => formData.append('removeImageIds', pid));
    }

    try {
      if (editingItem) {
        const res = await api.put(`/items/${editingItem._id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (res.data.success) { setModalOpen(false); onSaved(res.data.data, !editingItem); }
      } else {
        const res = await api.post('/items', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        if (res.data.success) { setModalOpen(false); onSaved(res.data.data, !editingItem); }
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to submit nomenclature item');
    } finally {
      setSubmitting(false);
    }
  };

  const labelProps = catalog
    ? { className: 'catalog-editor-label' }
    : { className: 'form-label fw-semibold', style: { fontSize: 'var(--fs-sm)' } };

  const editor = createPortal(
        <AnimatePresence>
          {modalOpen && (
          /* ── Backdrop: position:fixed covers everything, flex centres the card ── */
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className={catalog ? 'catalog-editor' : undefined}
            role="dialog"
            aria-modal="true"
            aria-label={editingItem ? 'Edit item' : 'New item'}
            tabIndex="-1"
            onKeyDown={event => {
              if (event.key === 'Escape') {
                event.stopPropagation();
                setModalOpen(false);
              }
            }}
            onClick={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1600,
              background: catalog ? 'rgba(0,0,0,0.32)' : 'rgba(0,0,0,0.55)',
              backdropFilter: catalog ? 'none' : 'blur(6px)',
              WebkitBackdropFilter: catalog ? 'none' : 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem',
            }}
          >
            {/* ── Card ── */}
            <motion.div
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.96, y: reduceMotion ? 0 : 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.96, y: reduceMotion ? 0 : 14 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              style={{
                width: '100%',
                maxWidth: catalog ? '520px' : '560px',
                maxHeight: 'calc(100dvh - 2rem)',
                background: 'var(--bg-card)',
                borderRadius: 'var(--radius-lg, 16px)',
                boxShadow: '0 24px 64px rgba(0,0,0,0.35)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* ── Sticky header ── */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: 'var(--ui-gap) var(--ui-padding)',
                  borderBottom: '1px solid var(--border-color)',
                  flexShrink: 0,
                }}
              >
                {catalog ? (
                  <h3 className="dashboard-table-title">{editingItem ? 'Edit Item' : 'Add New Item'}</h3>
                ) : <h3 className="fw-bold mb-0 text-success" style={{ fontSize: 'var(--fs-h3)' }}>
                  {editingItem ? 'Edit Nomenclature Item' : 'New Nomenclature Catalog Entry'}
                </h3>}
                <button
                  aria-label="Close item editor"
                  type="button"
                  onClick={() => setModalOpen(false)}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: 'var(--text-muted)', padding: 6, borderRadius: 8,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* ── Scrollable form body ── */}
              <div style={{ flex: 1, overflowY: 'auto', padding: 'var(--ui-padding)' }}>
                <form id="nomenclature-form" onSubmit={handleSubmit} className={catalog ? 'catalog-editor-fields' : 'd-flex flex-column gap-3'}>
                  {catalog && <CatalogImages previews={imagePreviews} limit={IMAGE_LIMIT}
                    onFiles={addImageFiles} onRemove={handleRemoveImage} />}
                  {formError && (
                    <div className="alert alert-danger py-2 px-3 rounded-3" style={{ fontSize: 'var(--fs-sm)' }}>
                      {formError}
                    </div>
                  )}

                  <div>
                    <label {...labelProps}>Nomenclature (Item Name)</label>
                    <input
                      autoFocus
                      type="text"
                      className="form-control"
                      required
                      placeholder="e.g. Sapper Shovel Mk.IV"
                      value={nomenclature}
                      onChange={(e) => setNomenclature(e.target.value)}
                    />
                  </div>

                  <div className={catalog ? 'catalog-editor-pair' : 'row g-3'}>
                    <div className={catalog ? undefined : 'col-md-6'}>
                      <label {...labelProps}>Unit of Issue</label>
                      <select
                        className="form-select"
                        value={unitOfIssue}
                        onChange={(e) => setUnitOfIssue(e.target.value)}
                      >
                        {Object.values(ITEM_UNITS).map(unit => (
                          <option key={unit} value={unit}>{unit}</option>
                        ))}
                      </select>
                    </div>

                    <div className={catalog ? undefined : 'col-md-6'}>
                      <label {...labelProps}>Ledger Folio No.</label>
                      <input
                        type="text"
                        className="form-control"
                        required
                        placeholder="e.g. LF/ENG/102"
                        value={ledgerFolio}
                        onChange={(e) => setLedgerFolio(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label {...labelProps}>Min Stock Warning Level</label>
                    <input
                      type="number"
                      className="form-control"
                      min="0"
                      value={minStockLevel}
                      onChange={(e) => setMinStockLevel(e.target.value)}
                    />
                  </div>

                  <div>
                    <label {...labelProps}>Description / Technical Specifications</label>
                    <textarea
                      className="form-control"
                      rows={catalog ? 2 : 3}
                      placeholder="Enter military hardware specifications or remarks..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>

                  {!catalog && <div>
                    <label {...labelProps}>
                      <Camera size={14} className="me-1" style={{ verticalAlign: 'text-top' }} />
                      Product / Item Images
                      <span className="text-muted fw-normal ms-1">
                        (optional · {imagePreviews.length}/{IMAGE_LIMIT})
                      </span>
                    </label>

                    {/* Thumbnail grid */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>

                      {/* Existing + new image thumbnails */}
                      {imagePreviews.map((preview, index) => (
                        <div
                          key={index}
                          style={{
                            position: 'relative',
                            width: 76,
                            height: 76,
                            borderRadius: 10,
                            overflow: 'hidden',
                            border: preview.isExisting
                              ? '2px solid var(--primary-green)'
                              : '2px solid var(--border-color)',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                            flexShrink: 0,
                          }}
                        >
                          <img
                            src={preview.src}
                            alt={`Image ${index + 1}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                          {/* Remove button */}
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(index)}
                            style={{
                              position: 'absolute', top: 4, right: 4,
                              background: 'rgba(0,0,0,0.65)', border: 'none',
                              borderRadius: '50%', width: 22, height: 22,
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              cursor: 'pointer', color: '#fff',
                              backdropFilter: 'blur(4px)',
                              padding: 0,
                            }}
                            title="Remove"
                          >
                            <X size={12} />
                          </button>
                          {/* Index badge */}
                          <div style={{
                            position: 'absolute', bottom: 0, left: 0, right: 0,
                            background: 'rgba(0,0,0,0.45)', color: '#fff',
                            fontSize: 'var(--fs-xs)', fontWeight: 700, textAlign: 'center',
                            padding: '2px 0',
                          }}>
                            {preview.isExisting ? '✓ saved' : `new`}
                          </div>
                        </div>
                      ))}

                      {/* Add-more zone (shown if below limit) */}
                      {imagePreviews.length < IMAGE_LIMIT && (
                        <label
                          htmlFor="item-images-upload"
                          style={{
                            width: 76, height: 76, borderRadius: 10,
                            border: '2px dashed var(--border-color)',
                            background: 'var(--bg-card)',
                            display: 'flex', flexDirection: 'column',
                            alignItems: 'center', justifyContent: 'center',
                            gap: 4, cursor: 'pointer',
                            flexShrink: 0,
                            textAlign: 'center',
                          }}
                          onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = '#22c55e'; }}
                          onDragLeave={(e) => { e.currentTarget.style.borderColor = ''; }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.currentTarget.style.borderColor = '';
                            if (e.dataTransfer.files) addImageFiles(e.dataTransfer.files);
                          }}
                        >
                          <div style={{
                            width: 32, height: 32, borderRadius: '50%',
                            background: 'rgba(34,197,94,0.12)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            color: '#22c55e',
                          }}>
                            <ImagePlus size={16} />
                          </div>
                          <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', fontWeight: 600, lineHeight: 1.3 }}>
                            Add
                          </span>
                          <input
                            id="item-images-upload"
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            multiple
                            style={{ display: 'none' }}
                            onChange={handleImageChange}
                          />
                        </label>
                      )}

                      {/* Empty state — show big dropzone when no images yet */}
                      {imagePreviews.length === 0 && (
                        <label
                          htmlFor="item-images-upload"
                          style={{
                            flex: 1, minWidth: 200, height: 110,
                            borderRadius: 12,
                            border: '2px dashed var(--border-color)',
                            background: 'var(--bg-card)',
                            display: 'flex', flexDirection: 'column',
                            alignItems: 'center', justifyContent: 'center',
                            gap: 8, cursor: 'pointer',
                            textAlign: 'center', padding: '0 16px',
                          }}
                          onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = '#22c55e'; }}
                          onDragLeave={(e) => { e.currentTarget.style.borderColor = ''; }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.currentTarget.style.borderColor = '';
                            if (e.dataTransfer.files) addImageFiles(e.dataTransfer.files);
                          }}
                        >
                          <div style={{
                            width: 44, height: 44, borderRadius: '50%',
                            background: 'rgba(34,197,94,0.12)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#22c55e',
                          }}>
                            <ImagePlus size={20} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 'var(--fs-sm)', color: 'var(--text-primary)' }}>
                              Click or drag & drop images
                            </div>
                            <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-muted)', marginTop: 2 }}>
                              JPG, PNG, WEBP · up to 5 images · 5 MB each
                            </div>
                          </div>
                        </label>
                      )}
                    </div>
                  </div>}

                </form>
              </div>

              {/* ── Pinned submit button ── */}
              <div className={catalog ? 'catalog-editor-actions' : undefined}
                style={{
                  padding: 'var(--ui-gap) var(--ui-padding)',
                  borderTop: '1px solid var(--border-color)',
                  flexShrink: 0,
                  background: 'var(--bg-card)',
                }}
              >
                {catalog && <button type="button" className="catalog-secondary-button"
                  onClick={() => setModalOpen(false)}>Cancel</button>}
                <button
                  type="submit"
                  form="nomenclature-form"
                  disabled={submitting}
                  className={catalog ? 'catalog-primary-button' : 'btn btn-primary-farm w-100 justify-content-center press-scale'}
                  style={{ padding: '0.5rem' }}
                >
                  {submitting ? (
                    <><span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Uploading & Saving...</>
                  ) : catalog ? (editingItem ? 'Save Changes' : 'Add Item') : editingItem ? 'Save Nomenclature' : 'Register Nomenclature'}
                </button>
              </div>
            </motion.div>
          </motion.div>
          )}
        </AnimatePresence>,
        document.body
      );

  return { editor, modalOpen, handleOpenAdd, handleOpenEdit };
}
