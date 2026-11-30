import { useState, useEffect, useCallback } from 'react';

function InfiniteScroll({ fetchItems, renderItem, threshold = 200 }) {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState(null);

  const observerRef = useCallback((node) => {
    if (loading || !hasMore) return;
    if (observer) observer.disconnect();
    observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && loadMore(),
      { rootMargin: `${threshold}px` }
    );
    if (node) observer.observe(node);
  }, [loading, hasMore, threshold]);

  const loadMore = async () => {
    setLoading(true);
    setError(null);
    try {
      const newItems = await fetchItems(page);
      setItems((prev) => [...prev, ...newItems]);
      setHasMore(newItems.length > 0);
      setPage((p) => p + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => loadMore(), []);
  useEffect(() => () => observer?.disconnect(), []);

  return (
    <div>
      {items.map(renderItem)}
      <div ref={observerRef}>
        {loading && 'Loading...'}
        {error && <p>Error: {error} <button onClick={loadMore}>Retry</button></p>}
        {!hasMore && !loading && !error && <p>No more items</p>}
      </div>
    </div>
  );
}

let observer = null;
export default InfiniteScroll;