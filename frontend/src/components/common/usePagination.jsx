import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../../api/api.js';
import './Pagination.css';

const size = 10;

function usePage(key) {
  const [cursor, setCursor] = useState({ key, page: 1 });
  const go = page => setCursor({ key, page });
  if (cursor.key !== key) go(1);
  return [cursor.key === key ? cursor.page : 1, go];
}

function pageView(rows, total, page, go) {
  const pages = Math.max(1, Math.ceil(total / size));
  const offset = (page - 1) * size;
  const start = Math.max(1, Math.min(page - 1, pages - 2));
  const controls = pages > 1 && (
    <nav className="list-pager" aria-label="Pagination">
      <span aria-live="polite">{offset + 1}–{Math.min(offset + size, total)} of {total}</span>
      <div>
        <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => go(page - 1)}><ChevronLeft size={16} /></button>
        {Array.from({ length: Math.min(3, pages) }, (_, i) => start + i).map(n => (
          <button type="button" key={n} aria-label={`Page ${n}`} aria-current={page === n ? 'page' : undefined} onClick={() => go(n)}>{n}</button>
        ))}
        <button type="button" aria-label="Next page" disabled={page === pages} onClick={() => go(page + 1)}><ChevronRight size={16} /></button>
      </div>
    </nav>
  );
  return { rows, offset, controls, showRow: index => go(Math.floor(index / size) + 1) };
}

export default function usePagination(items = [], key) {
  const [page, go] = usePage(key);
  const last = Math.max(1, Math.ceil(items.length / size));
  if (page > last) go(last);
  return pageView(items.slice((page - 1) * size, page * size), items.length, page, go);
}

export function useRegisterPage(user, path, field, filters) {
  const [page, go] = usePage(JSON.stringify([user?._id, path, filters]));
  const query = useQuery({
    queryKey: ['register', user?._id, user?.role, path, filters, page],
    queryFn: async ({ signal }) => {
      const res = await api.get(path, { params: { ...filters, page, limit: size }, signal });
      return res.data.data;
    },
    staleTime: 0,
    retry: false,
  });
  const total = query.data?.pagination?.total ?? query.data?.[field]?.length ?? 0;
  const last = Math.max(1, Math.ceil(total / size));
  if (query.data && page > last) go(last);
  return { ...pageView(query.data?.[field] ?? [], total, page, go),
    loading: query.isPending, isError: query.isError, refetch: query.refetch };
}
