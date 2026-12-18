import { useState, useRef, useLayoutEffect } from 'react';
import { motion } from 'framer-motion';
import { Filter } from 'lucide-react';

const PALETTE_LAYERS = [
  { key: 'stored', label: 'In stores', color: '#16A34A', lightColor: '#86EFAC' },
  { key: 'deployed', label: 'Deployed', color: '#7C3AED', lightColor: '#C4B5FD' },
  { key: 'underRepair', label: 'Under repair', color: '#F59E0B', lightColor: '#FCD34D' },
  { key: 'unserviceable', label: 'Unserviceable', color: '#DC3545', lightColor: '#FCA5A5' },
];

const DEMO_LAYERS = [
  { key: 'serviceable', label: 'Serviceable', color: '#16A34A', lightColor: '#86EFAC' },
  { key: 'stored', label: 'In Stores', color: '#2563EB', lightColor: '#93C5FD' },
  PALETTE_LAYERS[1],
  { ...PALETTE_LAYERS[2], label: 'Workshop' },
  { key: 'transit', label: 'In Transit', color: '#CBD5E1', lightColor: '#E2E8F0' },
];

export const StockDistributionBarCard = ({ stats, demo }) => {
  const cardRef = useRef(null);
  const tooltipRef = useRef(null);
  const [viewMode, setViewMode] = useState('establishments');
  const [activeIdx, setActiveIdx] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [hoveredSegment, setHoveredSegment] = useState(null);
  const [tooltipAnchor, setTooltipAnchor] = useState(null);
  const [tooltipPosition, setTooltipPosition] = useState({ left: 8, top: 8 });

  const layers = demo ? DEMO_LAYERS : PALETTE_LAYERS;
  const totalUnits = item => layers.reduce((sum, layer) => sum + item[layer.key], 0);
  const data = stats?.distribution?.[viewMode] ?? [];

  const currentSelectedIdx = hoveredIdx !== null ? hoveredIdx : activeIdx;
  const currentSegment = hoveredSegment;

  const peak = data.reduce((max, row) => Math.max(max, totalUnits(row)), 0);
  const magnitude = 10 ** Math.max(0, Math.floor(Math.log10(peak / 4)));
  const step = demo ? Math.ceil(peak * 1.15 / 100) * 25 : Math.max(1, Math.ceil(peak / (4 * magnitude)) * magnitude);
  const chartMax = step * 4;
  const yTicks = [4, 3, 2, 1, 0].map(i => i * step);

  const showSegmentTooltip = (item, layer, value, event) => {
    const cardBounds = cardRef.current?.getBoundingClientRect();
    if (!cardBounds) return;

    const segmentBounds = event.currentTarget.getBoundingClientRect();
    setHoveredSegment({ item, layer, value });
    setTooltipAnchor({
      x: segmentBounds.left + segmentBounds.width / 2 - cardBounds.left,
      y: segmentBounds.top - cardBounds.top,
    });
  };

  const clearSegmentTooltip = () => {
    setHoveredSegment(null);
    setTooltipAnchor(null);
  };

  useLayoutEffect(() => {
    if (!currentSegment || !tooltipAnchor || !cardRef.current || !tooltipRef.current) return;

    const cardBounds = cardRef.current.getBoundingClientRect();
    const tooltipBounds = tooltipRef.current.getBoundingClientRect();
    const maxLeft = Math.max(8, cardBounds.width - tooltipBounds.width - 8);
    const maxTop = Math.max(8, cardBounds.height - tooltipBounds.height - 8);

    setTooltipPosition({
      left: Math.min(Math.max(8, tooltipAnchor.x - tooltipBounds.width / 2), maxLeft),
      top: Math.min(Math.max(8, tooltipAnchor.y - tooltipBounds.height - 8), maxTop),
    });
  }, [currentSegment, tooltipAnchor]);

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3, transition: { duration: 0.2 } }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
      className="equipment-donut-card stock-distribution-card w-100 d-flex flex-column mb-0"
    >
      <div>
        <div className="equipment-donut-header mb-3">
          <div className="stock-card-heading">
            <h2 className="equipment-donut-title mb-0">Stock Distribution</h2>
            <span className="equipment-donut-subtitle">Stores and holdings allocation</span>
          </div>

          <label className="equipment-filter-pill stock-filter">
            <Filter size={13} aria-hidden="true" />
            <span className="visually-hidden">Group stock by</span>
            <select
              value={viewMode}
              onChange={(event) => {
                setViewMode(event.target.value);
                setActiveIdx(0);
                setHoveredIdx(null);
                clearSegmentTooltip();
              }}
            >
              <option value="establishments">By Establishments</option>
              <option value="nomenclature">By Nomenclature</option>
            </select>
          </label>
        </div>

        <div className="stock-dist-legend-row">
          {layers.map((layer) => {
            const total = data.reduce((sum, item) => sum + item[layer.key], 0);
            return (
            <div key={layer.key} className="stock-dist-legend-item">
              <span
                className="stock-dist-legend-dot"
                style={{ backgroundColor: layer.color }}
              />
              <span className="stock-dist-legend-name">{layer.label}</span>
              <span className="stock-dist-legend-total">{total.toLocaleString()}</span>
            </div>
            );
          })}
        </div>

      </div>

      {currentSegment && (
        <div
          ref={tooltipRef}
          className="stock-dist-tooltip"
          role="status"
          aria-live="polite"
          style={{ left: `${tooltipPosition.left}px`, top: `${tooltipPosition.top}px` }}
        >
          <span>{currentSegment.layer.label}</span>
          <span className="stock-dist-tooltip-separator" aria-hidden="true">·</span>
          <strong>{currentSegment.value.toLocaleString()} units</strong>
          <span className="stock-dist-tooltip-separator" aria-hidden="true">·</span>
          <span>{currentSegment.item.name}</span>
        </div>
      )}

      {data.length === 0 ? (
        <p className="text-muted text-center my-auto py-4">No tagged equipment to display.</p>
      ) : (
        <div className={`stock-dist-chart-container position-relative${demo && viewMode === 'establishments' ? ' stock-dist-compact' : ''}`}>
          <div className="stock-dist-yaxis">
            {yTicks.map((tick, i) => (
              <span key={i} className="stock-dist-ytick">{tick.toLocaleString()}</span>
            ))}
          </div>

          <div key={viewMode} className="stock-dist-bars-wrap" onScroll={clearSegmentTooltip}>
            <div className="stock-dist-gridlines">
              {yTicks.map((_, i) => (
                <div key={i} className="stock-dist-gridline" />
              ))}
            </div>

            <div className="stock-dist-columns">
              {data.map((item, colIdx) => {
                const isSelected = currentSelectedIdx === colIdx;
                const colTotal = totalUnits(item);

                return (
                  <div
                    key={item.id}
                    className={`stock-dist-column ${isSelected ? 'is-active' : ''}`}
                    onPointerEnter={() => setHoveredIdx(colIdx)}
                    onPointerLeave={(event) => {
                      setHoveredIdx(null);
                      if (event.pointerType !== 'touch') clearSegmentTooltip();
                    }}
                    onClick={() => setActiveIdx(colIdx)}
                    aria-label={`${item.name}: ${colTotal.toLocaleString()} total units`}
                  >
                    <div className="stock-dist-stack">
                      {layers.map(layer => {
                        const value = item[layer.key];
                        if (!value) return null;
                        const isHovered = currentSegment?.item.id === item.id && currentSegment?.layer.key === layer.key;
                        return (
                          <button
                            type="button"
                            key={layer.key}
                            className="stock-dist-segment"
                            style={{
                              '--segment-size': (value / chartMax) * 100 + '%',
                              backgroundColor: isSelected ? layer.color : layer.lightColor,
                              opacity: currentSegment && !isHovered ? 0.45 : 1,
                              boxShadow: isHovered ? `0 0 0 2px #fff, 0 0 14px ${layer.color}88` : undefined,
                            }}
                            onPointerEnter={(event) => showSegmentTooltip(item, layer, value, event)}
                            onPointerLeave={(event) => {
                              if (event.pointerType !== 'touch') clearSegmentTooltip();
                            }}
                            onClick={(event) => showSegmentTooltip(item, layer, value, event)}
                            onFocus={(event) => showSegmentTooltip(item, layer, value, event)}
                            onBlur={clearSegmentTooltip}
                            aria-label={`${item.name}, ${layer.label}: ${value.toLocaleString()} units`}
                          />
                        );
                      })}
                    </div>

                    <span title={item.name} className={`stock-dist-xlabel ${isSelected ? 'is-active-label' : ''}`}>
                      {item.name}
                    </span>
                    <span className="stock-dist-mobile-total">{colTotal.toLocaleString()}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default StockDistributionBarCard;
