const columnWidths = ['12%', '24%', '18%', '24%', '12%', '10%'];

const TableLoadingSkeleton = ({ rows = 5, columns = 6 }) => (
  <div role="status" aria-label="Loading records" aria-busy="true">
    <span className="visually-hidden">Loading records...</span>
    {Array.from({ length: rows }, (_, row) => (
      <div
        key={row}
        className="d-flex gap-3 py-3 align-items-center"
        style={{ borderBottom: '1px solid var(--border-color)' }}
        aria-hidden="true"
      >
        {Array.from({ length: columns }, (_, column) => (
          <div
            key={column}
            className="skeleton skeleton-text"
            style={{
              width: columnWidths[column % columnWidths.length],
              height: 14,
              marginBottom: 0,
            }}
          />
        ))}
      </div>
    ))}
  </div>
);

export default TableLoadingSkeleton;
