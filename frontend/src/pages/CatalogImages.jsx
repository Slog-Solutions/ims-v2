import { useState, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, ImagePlus } from 'lucide-react';

export default function CatalogImages({ previews, limit, onFiles, onRemove }) {
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState(null);
  const current = previews.find(image => image.src === selected) ?? previews[0];
  const reduceMotion = useReducedMotion();
  const full = previews.length >= limit;
  return (
    <div className="catalog-upload">
      <input type="file" multiple hidden ref={input} accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={event => { onFiles(event.target.files); event.target.value = ''; }} />
      <button type="button" className={dragging ? 'is-dragging' : ''}
        aria-label="Add item images" disabled={full} onClick={() => input.current.click()}
        onDragOver={event => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          onFiles(event.dataTransfer.files);
        }}>
        <AnimatePresence initial={false}>
          {current ? (
            <motion.img key={current.src} src={current.src} alt="Item preview"
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.8 }}
              animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.24, ease: 'easeOut' }} />
          ) : (
            <span><ImagePlus size={18} /> Drop item images or browse</span>
          )}
        </AnimatePresence>
      </button>
      {current && (
        <div className="catalog-upload-strip">
          {previews.map(({ src }, index) => (
            <div key={src}>
              <button type="button" aria-label={`Preview image ${index + 1}`} aria-pressed={src === current.src}
                onClick={() => setSelected(src)}>
                <img src={src} alt="" />
              </button>
              <button type="button" aria-label={`Remove image ${index + 1}`} onClick={() => onRemove(index)}>
                <X size={12} />
              </button>
            </div>
          ))}
          {!full && <button type="button" onClick={() => input.current.click()} aria-label="Add another image">
            <ImagePlus size={18} />
          </button>}
        </div>
      )}
    </div>
  );
}
