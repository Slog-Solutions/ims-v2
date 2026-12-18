import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';

const PALETTE = [
  { key: 'stored', label: 'In stores', centerLabel: 'In stores', color: '#16A34A' },
  { key: 'underRepair', label: 'Under repair (workshop)', centerLabel: 'Under repair', color: '#F59E0B' },
  { key: 'deployed', label: 'Deployed', centerLabel: 'Deployed', color: '#7C3AED' },
  { key: 'unserviceable', label: 'Unserviceable', centerLabel: 'Unserviceable', color: '#DC3545' },
];

const DEMO_PALETTE = [
  { key: 'serviceable', label: 'Serviceable (operational)', centerLabel: 'Serviceable', color: '#16A34A' },
  PALETTE[1],
  { key: 'operations', label: 'Deployed / in transit', centerLabel: 'Active operations', color: '#7C3AED' },
  { key: 'stored', label: 'Reserve / in stores', centerLabel: 'Reserve / in stores', color: '#2563EB' },
];

export const EquipmentHoldingsDonutCard = ({ stats, source, onSourceChange }) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const total = Number(stats?.totalPhysicalItems) || 0;
  const palette = source === 'demo' ? DEMO_PALETTE : PALETTE;
  const segments = useMemo(() => palette.map(layer => {
    const segment = { ...layer, value: stats?.[layer.key + 'Count'] ?? 0 };
    const percent = total > 0 ? (segment.value / total) * 100 : 0;
    const rounded = Math.round(percent);
    return {
      ...segment,
      percent,
      percentDisplay: segment.value > 0 && rounded === 0 ? '< 1%' : `${rounded}%`,
    };
  }), [palette, stats, total]);
  const activeHovered = hoveredIdx !== null ? segments[hoveredIdx] ?? null : null;
  const gaugeTicks = useMemo(() => {
    const tickCount = 56;
    const centerX = 128;
    const centerY = 112;
    const startAngle = 145;
    const sweep = 250;

    return Array.from({ length: tickCount }, (_, index) => {
      const progress = (index + 0.5) / tickCount;
      let fraction = 0;
      const segment = segments.find((item) => {
        fraction += total > 0 ? item.value / total : 0;
        return progress <= fraction;
      });
      const angle = ((startAngle + (sweep * index) / (tickCount - 1)) * Math.PI) / 180;
      const innerRadius = 86;
      const outerRadius = 99;

      return {
        x1: centerX + innerRadius * Math.cos(angle),
        y1: centerY + innerRadius * Math.sin(angle),
        x2: centerX + outerRadius * Math.cos(angle),
        y2: centerY + outerRadius * Math.sin(angle),
        segment,
      };
    });
  }, [segments, total]);
  const gaugeZones = useMemo(() => {
    const centerX = 128;
    const centerY = 112;
    const radius = 92.5;
    const startAngle = 145;
    const tickStep = 250 / (gaugeTicks.length - 1);
    const ranges = [];

    gaugeTicks.forEach((tick, index) => {
      if (!tick.segment) return;

      const currentRange = ranges[ranges.length - 1];
      if (currentRange?.segment.key === tick.segment.key) {
        currentRange.endIndex = index;
      } else {
        ranges.push({
          segment: tick.segment,
          segmentIndex: segments.findIndex(({ key }) => key === tick.segment.key),
          startIndex: index,
          endIndex: index,
        });
      }
    });

    return ranges.map(({ segment, segmentIndex, startIndex, endIndex }) => {
      const start = startAngle + startIndex * tickStep - (startIndex > 0 ? tickStep / 2 : 0);
      const end = startAngle + endIndex * tickStep + (endIndex < gaugeTicks.length - 1 ? tickStep / 2 : 0);
      const startRadians = (start * Math.PI) / 180;
      const endRadians = (end * Math.PI) / 180;
      const startX = centerX + radius * Math.cos(startRadians);
      const startY = centerY + radius * Math.sin(startRadians);
      const endX = centerX + radius * Math.cos(endRadians);
      const endY = centerY + radius * Math.sin(endRadians);
      const largeArc = end - start > 180 ? 1 : 0;

      return {
        segment,
        segmentIndex,
        path: `M ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY}`,
      };
    });
  }, [gaugeTicks, segments]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3, transition: { duration: 0.2 } }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="equipment-donut-card equipment-holdings-card w-100 d-flex flex-column mb-0"
    >
      <div className="equipment-donut-header">
        <div className="stock-card-heading">
          <h2 className="equipment-donut-title mb-0">Equipment analytics</h2>
          <span className="equipment-donut-subtitle">Sapper equipment holdings</span>
        </div>
        <label className="equipment-live-badge equipment-source">
          <span aria-hidden="true" />
          <span className="visually-hidden">Data source for both dashboard charts</span>
          <select value={source} onChange={event => onSourceChange(event.target.value)}>
            <option value="demo">Demo</option>
            <option value="inventory">Inventory</option>
          </select>
        </label>

      </div>

      <div className="equipment-donut-body">
        <div className="equipment-donut-chart-box">
          <div className="equipment-donut-svg-wrapper">
            <svg
              viewBox="0 0 256 176"
              className="equipment-donut-svg"
              role="img"
              aria-label={activeHovered
                ? `${activeHovered.centerLabel}: ${activeHovered.value.toLocaleString()} units`
                : `Total tagged equipment: ${total.toLocaleString()} units`}
            >
              {gaugeTicks.map((tick, index) => {
                const isHovered = activeHovered?.key === tick.segment?.key;
                return (
                  <line
                    key={index}
                    x1={tick.x1}
                    y1={tick.y1}
                    x2={tick.x2}
                    y2={tick.y2}
                    stroke={tick.segment?.color || '#DDE6E1'}
                    strokeWidth={isHovered ? 4.5 : 3.2}
                    strokeLinecap="round"
                    className={activeHovered && !isHovered ? 'gauge-tick-muted' : ''}
                  />
                );
              })}
              {gaugeZones.map(({ segment, segmentIndex, path }) => (
                <path
                  key={segment.key}
                  d={path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={28}
                  strokeLinecap="butt"
                  pointerEvents="stroke"
                  aria-hidden="true"
                  onPointerEnter={() => setHoveredIdx(segmentIndex)}
                  onPointerLeave={() => setHoveredIdx(null)}
                />
              ))}
            </svg>

            <div className="equipment-donut-center-info">
              <span className="equipment-donut-center-label" key={`label-${activeHovered?.key ?? 'total'}`}>
                {activeHovered ? activeHovered.centerLabel : 'Total tagged equipment'}
              </span>
              <span className="equipment-donut-center-val" key={`value-${activeHovered?.key ?? 'total'}`}>
                {activeHovered ? activeHovered.value.toLocaleString() : total.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        <div className="equipment-donut-legend">
          {segments.map((seg, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={seg.key}
                className={`equipment-legend-item ${isHovered ? 'is-hovered' : ''}`}
                onPointerEnter={() => setHoveredIdx(idx)}
                onPointerLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
                role="group"
                tabIndex={0}
                aria-label={`${seg.label}: ${seg.value.toLocaleString()} units, ${seg.percentDisplay} of total`}
              >
                <div className="equipment-legend-name-row">
                  <span
                    className="equipment-legend-dot"
                    style={{
                      backgroundColor: seg.color,
                      boxShadow: isHovered ? `0 0 10px ${seg.color}` : 'none',
                    }}
                  />
                  <span className="equipment-legend-label">{seg.label}</span>
                </div>
                <span className="equipment-legend-count">{seg.value.toLocaleString()} {seg.value === 1 ? 'unit' : 'units'}</span>
                <span className="equipment-legend-percent">{seg.percentDisplay}</span>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
};

export default EquipmentHoldingsDonutCard;
