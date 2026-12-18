import api from './api.js';

// Full catalog for cross-page filtering and item selectors.
export default async function fetchAllItems(search = '', signal) {
  const items = [];
  for (let page = 1; ; page++) {
    const response = await api.get('/items', { params: { search, limit: 200, page }, signal });
    if (!response.data.success) throw new Error('Failed to load catalog items');
    items.push(...response.data.data.items);
    if (page >= (response.data.data.pagination?.pages ?? 1)) return items;
  }
}
