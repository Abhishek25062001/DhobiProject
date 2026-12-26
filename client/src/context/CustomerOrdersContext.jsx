import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { orderService } from '../services/api';
import { emptyOrderFeed, ORDER_CHANGED_EVENT, startOrderFeed } from '../services/activeOrderFeed.mjs';

// How long the full order history may be reused before it is fetched again.
const HISTORY_REFRESH_MS = 3 * 60 * 1000;

const CustomerOrdersContext = createContext(null);

// One account-scoped snapshot and one polling loop for Home, details and history.
// Completed/cancelled orders remain here; only the Home selection filters them out.
export function CustomerOrdersProvider({ children }) {
  const { user, token, isAuthenticated } = useAuth();
  const identity = isAuthenticated && user?.role === 'customer' ? `${user._id}:${token}` : null;
  const [resource, setResource] = useState({ identity: null, ...emptyOrderFeed() });
  const feed = useRef(null);
  const cursors = useRef([null]);
  const nextCursor = useRef(null);
  const history = useRef(null);
  const historyAt = useRef(0);
  const historyStale = useRef(false);
  const lastActiveIds = useRef(new Set());
  const [loadingMore, setLoadingMore] = useState(false);
  useEffect(() => {
    setResource({ identity, ...emptyOrderFeed() });
    cursors.current = [null]; nextCursor.current = null;
    history.current = null; historyAt.current = 0; historyStale.current = false; lastActiveIds.current = new Set();
    if (!identity) return;
    const current = startOrderFeed({ load: async options => {
      // Only bookings in progress can change, so most checks fetch just those (one request).
      // The full history is fetched on the first load, after "load older", when a booking
      // leaves the active list (it was just delivered or cancelled), and every few minutes.
      const active = await orderService.getMyActiveOrders(options);
      const activeIds = new Set(active.activeOrders.map(order => order._id));
      const finished = [...lastActiveIds.current].some(id => !activeIds.has(id));
      if (!history.current || finished || historyStale.current || Date.now() - historyAt.current > HISTORY_REFRESH_MS) {
        const pages = await Promise.all(cursors.current.map(cursor => orderService.getMyOrders({ ...options, params: cursor ? { cursor } : {} })));
        history.current = pages.flatMap(page => page.orders);
        historyAt.current = Date.now();
        historyStale.current = false;
        nextCursor.current = pages.at(-1).nextCursor;
      }
      lastActiveIds.current = activeIds;
      // Active bookings come first in the merge, so their fresh copy replaces the history copy.
      return { success: true, orders: [...new Map([...active.activeOrders, ...history.current].map(order => [order._id, order])).values()].sort((a, b) => b._id.localeCompare(a._id)) };
    }, onChange: state => setResource({ identity, ...state }) });
    // The customer's own booking, cancellation or payment marks the history as changed.
    const changed = () => { historyStale.current = true; };
    window.addEventListener(ORDER_CHANGED_EVENT, changed);
    feed.current = current;
    return () => { current.stop(); window.removeEventListener(ORDER_CHANGED_EVENT, changed); feed.current = null; };
  }, [identity]);
  const refresh = useCallback(() => feed.current?.refresh(), []);
  const state = identity && resource.identity === identity ? resource : emptyOrderFeed();
  const loadMore = async () => {
    if (!nextCursor.current || loadingMore) return;
    cursors.current.push(nextCursor.current); historyStale.current = true; setLoadingMore(true);
    try { await refresh(); } finally { setLoadingMore(false); }
  };
  const value = { ...state, refresh, loadMore, hasMore: Boolean(nextCursor.current), loadingMore, enabled: Boolean(identity), loading: Boolean(identity && !state.lastUpdated && !state.error) };
  return <CustomerOrdersContext.Provider value={value}>{children}</CustomerOrdersContext.Provider>;
}

export function useCustomerOrders() {
  const context = useContext(CustomerOrdersContext);
  if (!context) throw new Error('CustomerOrdersProvider is required.');
  return context;
}
