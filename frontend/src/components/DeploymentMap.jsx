import usePagination from '../components/common/usePagination.jsx';
import { useState } from 'react';
import { MapPin, X } from 'lucide-react';
import './DeploymentMap.css';

const categories = [
  { label: 'In store', color: '#45deb0' },
  { label: 'Deployed', color: '#7dbbff' },
  { label: 'Under repair', color: '#ffbd52' },
  { label: 'Unserviceable', color: '#ff7474' },
];

function category(item) {
  if (item.serviceability === 'unserviceable') return 3;
  if (item.serviceability === 'under_repair') return 2;
  return ['deployed', 'task_assigned'].includes(item.status) ? 1 : 0;
}

function coordinates(lat, lng) {
  return `${Math.abs(lat).toFixed(4)}°${lat < 0 ? 'S' : 'N'}  ${Math.abs(lng).toFixed(4)}°${lng < 0 ? 'W' : 'E'}`;
}

// Fit the visible set to five columns and three rows, with north at the top.
function groupMarkers(markers) {
  const items = markers.filter(({ lat, lng }) =>
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180);
  const totals = categories.map(() => 0);
  const cells = new Map();
  let north = -90, south = 90, east = -180, west = 180;
  for (const { lat, lng } of items) {
    north = Math.max(north, lat);
    south = Math.min(south, lat);
    east = Math.max(east, lng);
    west = Math.min(west, lng);
  }
  for (const item of items) {
    const col = east === west ? 2 : Math.min(4, Math.floor(5 * (item.lng - west) / (east - west)));
    const row = north === south ? 1 : Math.min(2, Math.floor(3 * (north - item.lat) / (north - south)));
    const name = 'ABCDE'[col] + (row + 1);
    if (!cells.has(name)) cells.set(name, { name, col, row, items: [], groups: categories.map(() => []) });
    const cell = cells.get(name);
    const index = category(item);
    cell.items.push(item);
    cell.groups[index].push(item);
    totals[index]++;
  }
  return { cells, totals, count: items.length, center: coordinates((north + south) / 2, (east + west) / 2) };
}

function Sector({ cell, selected, onClick }) {
  const { name, col, row, items, groups } = cell;
  const [hover, setHover] = useState(null);
  const overflow = items.length > 16;
  // Crowded sectors show the total and one swatch per present status.
  const dots = groups.flatMap((group, index) => {
    if (overflow && group.length > 1) return [{ index, count: group.length }];
    return group.map(item => ({ index, item }));
  });
  const dot = dots[hover?.position];
  const item = dot?.item;
  function showDetails(event, position) {
    if (event.pointerType === 'touch') return;
    const target = event.currentTarget.getBoundingClientRect();
    const grid = event.currentTarget.closest('.deployment-grid').getBoundingClientRect();
    const x = target.left + target.width / 2 - grid.left;
    const y = target.top + target.height / 2 - grid.top;
    setHover({ position, x, y, below: y < grid.height / 2 });
  }
  const columns = overflow ? dots.length : Math.min(4, Math.ceil(Math.sqrt(dots.length)));
  const rows = Math.ceil(dots.length / columns);
  return (
    <button type="button" className="deployment-sector" aria-pressed={selected}
      aria-label={`Sector ${name}, ${items.length} items`} onClick={onClick}
      style={{ gridColumn: col + 1, gridRow: row + 1 }}>
      <svg viewBox="0 0 100 110" aria-hidden="true">
        <path d="M50 2 97 28V82L50 108 3 82V28Z" />
        <text x="50" y="28">{name}</text>
        {dots.map(({ index }, i) => {
          const line = Math.floor(i / columns);
          const width = Math.min(columns, dots.length - line * columns);
          return <circle key={i} fill={categories[index].color}
            onPointerEnter={event => showDetails(event, i)}
            onPointerLeave={() => setHover(null)}
            cx={50 + (i % columns - (width - 1) / 2) * 15}
            cy={(overflow ? 76 : 59) + (line - (rows - 1) / 2) * 13}
            r={dots.length <= 4 ? 5.5 : 4.2} />;
        })}
        {overflow && <text className="deployment-total" x="50" y="60">{items.length}</text>}
      </svg>
      {dot && <span role="tooltip" className="deployment-tooltip" style={{
        '--dot-x': `${hover.x}px`,
        top: hover.y + (hover.below ? 14 : -14),
        transform: hover.below ? 'none' : 'translateY(-100%)',
      }}>
        <strong>{item ? item.nomenclature : `Sector ${name} · ${dot.count} items`}</strong>
        {item && <span>{item.serialNumber} · {item.locationName}</span>}
        <span><i style={{ background: categories[dot.index].color }} />{categories[dot.index].label}
          {item?.status === 'task_assigned' && ' · Task assigned'}</span>
      </span>}
    </button>
  );
}

export default function DeploymentMap({ markers = [] }) {
  const [selection, setSelection] = useState(null);
  const { cells, totals, count, center } = groupMarkers(markers);
  const active = cells.get(selection);
  const sectorPage = usePagination(active?.items, selection);
  return (
    <section className="card-farm deployment-map" aria-label="Tactical Deployment Map">
      <header>
        <div>
          <h3>Tactical Deployment Map</h3>
          <p>{count ? 'Select a sector to view equipment and location details.' : 'No equipment coordinates available.'}</p>
        </div>
        <span><MapPin size={15} />{count} mapped</span>
      </header>
      <div className="deployment-grid">
        <div className="deployment-reference">
          <span><svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true"><path d="M7 1 13 17 7 13 1 17Z" fill="currentColor" /></svg> N</span>
          {count > 0 && <span>Center &nbsp;{center}</span>}
        </div>
        <div className="deployment-sectors">
          {[...cells.values()].map(cell => <Sector key={cell.name} cell={cell} selected={active === cell}
            onClick={() => setSelection(active === cell ? null : cell.name)} />)}
          {!count && <span>No locations to display</span>}
        </div>
        <div className="deployment-legend">
          {categories.map(({ label, color }, index) =>
            <span key={label}><i style={{ background: color }} />{label} <strong>{totals[index]}</strong></span>)}
        </div>
      </div>
      {active && <div className="deployment-details">
        <strong>Sector {active.name} · {active.items.length} {active.items.length === 1 ? 'item' : 'items'}</strong>
        <button type="button" aria-label="Close sector details" onClick={() => setSelection(null)}><X size={17} /></button>
        <ul key={selection}>
          {sectorPage.rows.map(item => <li className="data-row" key={item.id || item.serialNumber}>
            <div><b>{item.serialNumber}</b> · {item.nomenclature}<br />{item.locationName} · {coordinates(item.lat, item.lng)}</div>
            <span><i style={{ background: categories[category(item)].color }} />{categories[category(item)].label}
              {item.status === 'task_assigned' && ' · Task assigned'}</span>
          </li>)}
        </ul>
        {sectorPage.controls}
      </div>}
    </section>
  );
}
