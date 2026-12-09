'use client';

import { Copy } from '../../language';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '../../../../lib/supabase/client';

type Seller = { id: string; shop_name: string; status: string };
type SellerOrder = {
  id: string;
  order_id: string;
  seller_order_number: string | null;
  status: string;
  subtotal: number | null;
  seller_amount: number | null;
  razorpay_collection_state: 'OPEN' | 'PAID' | null;
  created_at: string;
};
type MarketplaceOrder = {
  id: string;
  order_number: string;
  order_status: string;
  payment_status: string;
  payment_method: string;
  delivery_method: string;
  customer_notes: string | null;
  total_amount: number;
  created_at: string;
};
type CollectionState = 'OPEN' | 'PAID';
type SellerPayment = { order_id: string; collection_state: CollectionState };
type DeliveryWindow = { order_id: string; delivery_window_start: string; delivery_window_end: string };
type OrderItem = {
  order_id: string;
  product_name_snapshot: string;
  sku_snapshot: string | null;
  unit: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
};

const supabase = createClient();
const money = (value: number | null | undefined) =>
  '₹' + Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const readable = (value: string | null | undefined) =>
  (value || '—').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function SellerOrdersPage() {
  const [seller, setSeller] = useState<Seller | null>(null);
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [marketOrders, setMarketOrders] = useState<Record<string, MarketplaceOrder>>({});
  const [paymentStatusAvailable, setPaymentStatusAvailable] = useState(false);
  const [payments, setPayments] = useState<Record<string, CollectionState>>({});
  const [windows, setWindows] = useState<Record<string, DeliveryWindow>>({});
  const [itemsByOrder, setItemsByOrder] = useState<Record<string, OrderItem[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);
  const [filter, setFilter] = useState('ALL');
        const [search, setSearch] = useState(() => typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('search') || '');
  const [updatingOrderId, setUpdatingOrderId] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  useEffect(() => {
    void loadOrders();
  }, []);

  async function loadOrders() {
    setLoading(true);
    setError('');
    setNeedsLogin(false);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (!user) {
        setNeedsLogin(true);
        setError('Please sign in with your seller account to view orders.');
        return;
      }
      if (userError) throw userError;

      const { data: sellerData, error: sellerError } = await supabase
        .from('marketplace_sellers')
        .select('id, shop_name, status')
        .eq('user_id', user.id)
        .maybeSingle();
      if (sellerError) throw sellerError;
      if (!sellerData) {
        setError('There is no seller account linked to this sign-in.');
        return;
      }
      if (sellerData.status !== 'ACTIVE') {
        setError('This seller account is not active. Contact BodhiMart administration for help.');
        return;
      }
      setSeller(sellerData);
      setWindows({});

      const { data: sellerOrderRows, error: ordersError } = await supabase
        .from('marketplace_seller_orders')
        .select('id, order_id, seller_order_number, status, subtotal, seller_amount, created_at')
        .eq('seller_id', sellerData.id)
        .order('created_at', { ascending: false })
        .limit(100);
      if (ordersError) throw ordersError;

      const orderRows = (sellerOrderRows || []) as SellerOrder[];
      setOrders(orderRows);
      const ids = orderRows.map((order) => order.order_id).filter((id, index, all) => all.indexOf(id) === index);
      if (ids.length === 0) {
        setMarketOrders({});
        setItemsByOrder({});
        setPayments({});
        return;
      }

      const [marketResult, itemResult, windowResult, paymentResult] = await Promise.all([
        supabase
          .from('marketplace_orders')
          .select('id, order_number, order_status, payment_status, payment_method, delivery_method, customer_notes, total_amount, created_at')
          .in('id', ids),
        supabase
          .from('marketplace_order_items')
          .select('order_id, product_name_snapshot, sku_snapshot, unit, quantity, unit_price, line_total')
          .eq('seller_id', sellerData.id)
          .in('order_id', ids),
        supabase.rpc('bodhimart_seller_delivery_windows', { p_orders: ids }),
        supabase.rpc('bodhimart_seller_razorpay_statuses', { p_orders: ids }),
      ]);
      if (marketResult.error) throw marketResult.error;
      if (itemResult.error) throw itemResult.error;

      const marketMap: Record<string, MarketplaceOrder> = {};
      for (const row of (marketResult.data || []) as MarketplaceOrder[]) marketMap[row.id] = row;
      const itemMap: Record<string, OrderItem[]> = {};
      for (const row of (itemResult.data || []) as OrderItem[]) {
        itemMap[row.order_id] ||= [];
        itemMap[row.order_id].push(row);
      }
      setWindows(Object.fromEntries(((windowResult.data ?? []) as DeliveryWindow[]).map((window) => [window.order_id, window])));
      setPaymentStatusAvailable(!paymentResult.error);
      setPayments(Object.fromEntries(((paymentResult.data ?? []) as SellerPayment[]).map((row) => [row.order_id, row.collection_state])));
      setMarketOrders(marketMap);
      setItemsByOrder(itemMap);
    } catch (cause) {
      console.error('Unable to load seller orders.', cause);
      setError('Orders could not be loaded. Please refresh and try again.');
    } finally {
      setLoading(false);
    }
  }

  async function rejectOrder(orderId: string) {
    const reason = window.prompt('Why are you rejecting this order? This cancels the whole unpaid order if no seller has accepted it.');
    if (reason === null) return;
    if (reason.trim().length < 3 || reason.trim().length > 300) {
      setActionMessage('Enter a reason between 3 and 300 characters.');
      return;
    }
    setUpdatingOrderId(orderId);
    setActionMessage('');
    try {
      const { error } = await supabase.rpc('seller_reject_marketplace_order', { p_seller_order_id: orderId, p_reason: reason.trim() });
      if (error) {
        setActionMessage('The order could not be rejected. Only unpaid orders that no seller has accepted can be rejected here.');
        return;
      }
      setActionMessage('Order rejected. Stock was restored and the buyer was notified.');
      await loadOrders();
    } catch {
      setActionMessage('Unable to confirm rejection. Refresh the order before trying again.');
    } finally {
      setUpdatingOrderId('');
    }
  }

  async function advanceOrder(orderId: string, currentStatus: string) {
    setUpdatingOrderId(orderId);
    setActionMessage('');
    try {
      let actionError;
      if (currentStatus === 'PLACED') {
        ({ error: actionError } = await supabase.rpc('seller_accept_marketplace_order', { p_seller_order_id: orderId }));
      } else if (currentStatus === 'ACCEPTED') {
        ({ error: actionError } = await supabase.rpc('seller_start_marketplace_order_processing', { p_seller_order_id: orderId }));
      } else if (currentStatus === 'PROCESSING') {
        ({ error: actionError } = await supabase.rpc('seller_mark_marketplace_order_packed', { p_seller_order_id: orderId }));
      } else {
        throw new Error('This order cannot be advanced from its current status.');
      }
      if (actionError) throw actionError;
      setActionMessage(currentStatus === 'PLACED' ? 'Order accepted.' : currentStatus === 'ACCEPTED' ? 'Order preparation started.' : 'Order marked as packed.');
      await loadOrders();
    } catch (cause) {
      console.error('Unable to advance seller order.', cause);
      setActionMessage('The order could not be updated. Refresh and try again.');
    } finally {
      setUpdatingOrderId('');
    }
  }

  async function markReady(orderId: string, deliveryMethod: string) {
    setUpdatingOrderId(orderId);
    setActionMessage('');
    try {
      const { error: acceptError } = await supabase.rpc('seller_mark_marketplace_order_ready', {
        p_seller_order_id: orderId,
      });
      if (acceptError) throw acceptError;
      setActionMessage(deliveryMethod === 'PICKUP' ? 'Order is ready for customer pickup.' : 'Order is ready for dispatch.');
      await loadOrders();
    } catch (cause) {
      console.error('Unable to mark seller order ready.', cause);
      setActionMessage('The order could not be updated. Refresh and try again.');
    } finally {
      setUpdatingOrderId('');
    }
  }

  async function markPickedUp(orderId: string) {
    setUpdatingOrderId(orderId);
    setActionMessage('');
    try {
      const { error: pickupError } = await supabase.rpc('seller_mark_marketplace_order_picked_up', {
        p_seller_order_id: orderId,
      });
      if (pickupError) throw pickupError;
      setActionMessage('Pickup recorded. Payment status is unchanged.');
      await loadOrders();
    } catch (cause) {
      console.error('Unable to record marketplace order pickup.', cause);
      setActionMessage('Pickup could not be recorded. Refresh and try again.');
    } finally {
      setUpdatingOrderId('');
    }
  }

  async function markDispatched(orderId: string) {
    setUpdatingOrderId(orderId);
    setActionMessage('');
    try {
      const { error: dispatchError } = await supabase.rpc('seller_mark_marketplace_order_dispatched', {
        p_seller_order_id: orderId,
      });
      if (dispatchError) throw dispatchError;
      setActionMessage('Order marked as dispatched.');
      await loadOrders();
    } catch (cause) {
      console.error('Unable to mark seller order dispatched.', cause);
      setActionMessage('The order could not be updated. Refresh and try again.');
    } finally {
      setUpdatingOrderId('');
    }
  }

    async function markDelivered(orderId: string) {
    setUpdatingOrderId(orderId);
    setActionMessage('');
    try {
      const { error: deliveryError } = await supabase.rpc('seller_mark_marketplace_order_delivered', {
        p_seller_order_id: orderId,
      });
      if (deliveryError) throw deliveryError;
      setActionMessage('Delivery recorded. Payment status is unchanged.');
      await loadOrders();
    } catch (cause) {
      console.error('Unable to record marketplace order delivery.', cause);
      setActionMessage('The order could not be updated. Refresh and try again.');
    } finally {
      setUpdatingOrderId('');
    }
  }

const statuses = useMemo(() => orders.map((order) => order.status).filter((status, index, all) => all.indexOf(status) === index).sort(), [orders]);
  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((order) => {
      const market = marketOrders[order.order_id];
      const matchesStatus = filter === 'ALL' || order.status === filter;
      const itemText = (itemsByOrder[order.order_id] || [])
        .map((item) => [item.product_name_snapshot, item.sku_snapshot].join(' '))
        .join(' ')
        .toLowerCase();
      const matchesSearch = !term
        || (order.seller_order_number || '').toLowerCase().includes(term)
        || (market?.order_number || '').toLowerCase().includes(term)
                        || itemText.includes(term)
        || order.id.toLowerCase().includes(term);
      return matchesStatus && matchesSearch;
    });
  }, [orders, marketOrders, itemsByOrder, filter, search]);

  return (
    <main className="orders-page">
      <div className="orders-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/bodhimart/seller/dashboard"><Copy en="Seller dashboard" hi="विक्रेता डैशबोर्ड" /></Link>
          <span aria-hidden="true">/</span>
          <span><Copy en="Orders" hi="ऑर्डर" /></span>
        </nav>

        <header className="page-header">
          <div>
            <p className="eyebrow">BODHIMART SELLER CENTER</p>
            <h1><Copy en="Customer orders" hi="ग्राहकों के ऑर्डर" /></h1>
            <p>{seller ? seller.shop_name : 'View orders placed for your products.'}</p>
          </div>
          <div className="header-actions">
            <Link className="secondary" href="/bodhimart/seller/dashboard"><Copy en="Dashboard" hi="डैशबोर्ड" /></Link>
            <button className="primary" type="button" onClick={() => void loadOrders()} disabled={loading}>
              {loading ? 'Refreshing…' : '↻ Refresh'}
            </button>
          </div>
        </header>

        {actionMessage && <p className="action-message" role="status">{actionMessage}</p>}

        {error ? (
          <section className="message-card" role="alert">
            <h2><Copy en="Orders unavailable" hi="ऑर्डर उपलब्ध नहीं हैं" /></h2>
            <p>{error}</p>
            <div className="error-actions">
              <button className="primary" type="button" onClick={() => void loadOrders()}><Copy en="Try again" hi="फिर कोशिश करें" /></button>
              {needsLogin && <Link className="secondary" href="/login?account=seller&redirect=%2Fbodhimart%2Fseller%2Fdashboard"><Copy en="Sign in" hi="साइन इन करें" /></Link>}
            </div>
          </section>
        ) : loading ? (
          <section className="message-card" aria-live="polite">
            <p><Copy en="Loading your orders…" hi="आपके ऑर्डर लोड हो रहे हैं…" /></p>
          </section>
        ) : orders.length === 0 ? (
          <section className="message-card">
            <div className="empty-icon" aria-hidden="true">🛍️</div>
            <h2><Copy en="No orders yet" hi="अभी कोई ऑर्डर नहीं है" /></h2>
            <p>When customers order your products, they will appear here.</p>
            <Link className="secondary" href="/bodhimart/seller/inventory"><Copy en="Check inventory" hi="स्टॉक देखें" /></Link>
          </section>
        ) : (
          <>
            <section className="filters" aria-label="Filter orders">
              <label>
                <span><Copy en="Search orders" hi="ऑर्डर खोजें" /></span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Order number or product"
                />
              </label>
              <label>
                <span><Copy en="Order status" hi="ऑर्डर की स्थिति" /></span>
                <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                  <option value="ALL"><Copy en="All statuses" hi="सभी स्थितियाँ" /></option>
                  {statuses.map((status) => <option key={status} value={status}>{readable(status)}</option>)}
                </select>
              </label>
              <p className="result-count">{filteredOrders.length} of {orders.length} orders</p>
            </section>

            {filteredOrders.length === 0 ? (
              <section className="message-card">
                <h2><Copy en="No matching orders" hi="कोई मिलता-जुलता ऑर्डर नहीं मिला" /></h2>
                <p>Try a different search or status filter.</p>
              </section>

            ) : (
              <section className="order-list" aria-label="Seller orders">
                {filteredOrders.map((order) => {
                  const market = marketOrders[order.order_id];
                  const items = itemsByOrder[order.order_id] || [];
                  return (
                    <article className="order-card" key={order.id}>
                      <div className="order-heading">
                        <div>
                          <p className="eyebrow">SELLER ORDER</p>
                          <h2>{order.seller_order_number || order.id.slice(0, 8)}</h2>
                          <p className="muted">
                            Customer order {market?.order_number || '—'} ·{' '}
                            {new Date(order.created_at).toLocaleString('en-IN')}
                          </p>
                        </div>
                        <div className="status-stack">
                          <span className="status-pill">{readable(order.status)}</span>
                          {['PLACED', 'ACCEPTED', 'PROCESSING'].includes(order.status) && (
                            <button
                              className="accept-button"
                              type="button"
                              onClick={() => void advanceOrder(order.id, order.status)}
                              disabled={updatingOrderId === order.id}
                            >
                              {updatingOrderId === order.id ? 'Saving…' : order.status === 'PLACED' ? 'Accept order' : order.status === 'ACCEPTED' ? 'Start preparing' : 'Mark packed'}
                            </button>
                          )}
                          {order.status === 'PLACED' && (
                            <button type="button" disabled={updatingOrderId === order.id}
                              onClick={() => void rejectOrder(order.id)}
                              className="min-h-11 rounded-lg border border-red-700 px-3 font-semibold text-red-800 disabled:opacity-50">
                              <Copy en="Reject order" hi="ऑर्डर अस्वीकार करें" />
                            </button>
                          )}
                          {order.status === 'PACKED' && (
                            <button
                              className="accept-button"
                              type="button"
                              onClick={() => void markReady(order.id, market?.delivery_method || '')}
                              disabled={updatingOrderId === order.id}
                            >
                              {updatingOrderId === order.id ? 'Saving…' : market?.delivery_method === 'PICKUP' ? 'Ready for pickup' : 'Ready for dispatch'}
                            </button>
                          )}
                          {order.status === 'READY_FOR_DISPATCH' && market?.delivery_method !== 'PICKUP' && (
                            <button
                              className="accept-button"
                              type="button"
                              onClick={() => void markDispatched(order.id)}
                              disabled={updatingOrderId === order.id}
                            >
                              {updatingOrderId === order.id ? 'Saving…' : 'Mark dispatched'}
                            </button>
                          )}
                          {order.status === 'DISPATCHED' && market?.delivery_method !== 'PICKUP' && (
                            <button
                              className="accept-button"
                              type="button"
                              onClick={() => void markDelivered(order.id)}
                              disabled={updatingOrderId === order.id}
                            >
                              {updatingOrderId === order.id ? 'Saving…' : 'Mark delivered'}
                            </button>
                          )}

                          {order.status === 'READY' && market?.delivery_method === 'PICKUP' && (
                            <button
                              className="accept-button"
                              type="button"
                              onClick={() => void markPickedUp(order.id)}
                              disabled={updatingOrderId === order.id}
                            >
                              {updatingOrderId === order.id ? 'Saving…' : 'Mark picked up'}
                            </button>
                          )}
                          <span className="muted">
                            {payments[order.order_id] === 'PAID' ? (
                              <Copy en="Paid through Razorpay" hi="रेज़रपे से भुगतान हो गया" />
                            ) : payments[order.order_id] === 'OPEN' ? (
                              <Copy en="Razorpay payment pending. Wait for confirmation before collecting." hi="रेज़रपे भुगतान लंबित है। भुगतान लेने से पहले पुष्टि की प्रतीक्षा करें।" />
                            ) : market?.payment_status === 'PAID' ? (
                              <Copy en="Payment confirmed" hi="भुगतान की पुष्टि हो गई" />
                            ) : !paymentStatusAvailable ? (
                              <Copy en="Check payment status with BodhiMart" hi="बोधिमार्ट से भुगतान की स्थिति जाँचें" />
                            ) : market?.payment_method ? (
                              <>Payment: {readable(market.payment_status)} · {market.payment_method === 'PAY_AT_PICKUP' ? 'collect at pickup' : 'collect on delivery'}</>
                            ) : (
                              <Copy en="Check payment status with BodhiMart" hi="बोधिमार्ट से भुगतान की स्थिति जाँचें" />
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="order-meta">
                        <div><span><Copy en="Fulfilment" hi="ऑर्डर पूरा करने का तरीका" /></span><strong>{readable(market?.delivery_method)}</strong></div>
                        <div><span><Copy en="Items subtotal" hi="सामान का उप-योग" /></span><strong>{money(order.subtotal)}</strong></div>
                        <div><span><Copy en="Seller amount" hi="विक्रेता की राशि" /></span><strong>{money(order.seller_amount)}</strong></div>
                        <div><span><Copy en="Order total" hi="ऑर्डर का कुल" /></span><strong>{money(market?.total_amount)}</strong></div>
                      </div>

                      <div className="items">
                        <h3><Copy en="Items" hi="सामान" /></h3>
                        {items.length ? (
                          <ul>
                            {items.map((item, index) => (
                              <li key={item.order_id + ':' + item.sku_snapshot + ':' + index}>
                                <span>
                                  <strong>{item.product_name_snapshot}</strong>
                                  <small>{item.sku_snapshot || 'No SKU'} · {item.quantity} {item.unit || 'unit'} × {money(item.unit_price)}</small>
                                </span>
                                <strong>{money(item.line_total)}</strong>
                              </li>
                            ))}
                          </ul>
                        ) : <p className="muted">Item details are not available for this order.</p>}
                      </div>

                      {windows[order.order_id] && (
                        <p className="text-sm font-semibold"><Copy en="Booked delivery window" hi="बुक किया गया डिलीवरी समय" />{' '}
                          {new Date(windows[order.order_id].delivery_window_start).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} – {new Date(windows[order.order_id].delivery_window_end).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
                        </p>
                      )}
                      {market?.customer_notes && (
                        <div className="seller-note">
                          <strong><Copy en="Note for seller" hi="विक्रेता के लिए संदेश" /></strong>
                          <p>{market.customer_notes}</p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>
            )}
          </>
        )}
      </div>

      <style jsx>{`
        .orders-page { min-height: 75vh; background: #f5f8f5; padding: 34px 20px 60px; }
        .orders-shell { max-width: 1100px; margin: 0 auto; }
        .breadcrumbs { display:flex; gap:9px; color:#728075; font-size:13px; margin-bottom:18px; }
        .breadcrumbs a { color:#145c2b; text-decoration:none; font-weight:700; }
        .page-header { display:flex; justify-content:space-between; align-items:flex-end; gap:20px; margin-bottom:22px; }
        .eyebrow { color:#145c2b; font-size:11px; font-weight:800; letter-spacing:1.3px; margin:0 0 6px; }
        h1 { color:#173d24; font-size:32px; margin:0; }
        .page-header p:not(.eyebrow) { color:#667267; margin:7px 0 0; }
        .header-actions { display:flex; gap:9px; flex-wrap:wrap; }
        .primary,.secondary { display:inline-flex; justify-content:center; align-items:center; border:0; border-radius:9px; padding:11px 16px; font-weight:700; font-size:14px; text-decoration:none; cursor:pointer; }
        .primary { background:#145c2b; color:white; }
        .primary:disabled { opacity:.65; cursor:wait; }
        .error-actions { display:flex; justify-content:center; gap:10px; flex-wrap:wrap; }
        .secondary { background:white; color:#145c2b; border:1px solid #dce6dd; }
        .message-card { background:white; border:1px solid #e2e9e3; border-radius:16px; padding:42px 24px; text-align:center; box-shadow:0 4px 18px rgba(0,0,0,.04); }
        .message-card h2 { color:#173d24; margin:8px 0; }
        .message-card p { color:#68736b; margin:8px 0 18px; }
        .empty-icon { font-size:38px; }
        .filters { display:grid; grid-template-columns:minmax(240px,1fr) 220px auto; gap:14px; align-items:end; background:white; border:1px solid #e2e9e3; border-radius:14px; padding:16px; margin-bottom:16px; }
        .filters label span { display:block; color:#546157; font-size:12px; font-weight:700; margin-bottom:6px; }
        input,select { width:100%; height:42px; border:1px solid #d8e2d9; border-radius:8px; padding:0 11px; background:white; color:#26372b; font:inherit; }
        .result-count { color:#68736b; font-size:13px; margin:0; padding-bottom:12px; white-space:nowrap; }
        .order-list { display:grid; gap:15px; }
        .order-card { background:white; border:1px solid #e2e9e3; border-radius:15px; padding:20px; box-shadow:0 4px 18px rgba(0,0,0,.035); }
        .order-heading { display:flex; justify-content:space-between; gap:16px; padding-bottom:15px; border-bottom:1px solid #edf1ed; }
        .order-heading h2 { color:#173d24; font-size:19px; margin:0; }
        .muted { color:#778078; font-size:12px; margin:6px 0 0; }
        .status-stack { display:flex; flex-direction:column; align-items:flex-end; gap:7px; text-align:right; }
        .accept-button { border:0; border-radius:8px; padding:8px 12px; background:#145c2b; color:#fff; font:inherit; font-size:12px; font-weight:700; cursor:pointer; }
        .accept-button:disabled { opacity:.65; cursor:wait; }
        .action-message { max-width:1100px; margin:0 auto 14px; padding:11px 14px; border-radius:9px; background:#eaf4ec; color:#145c2b; font-size:13px; }
        .status-pill { display:inline-flex; border-radius:99px; background:#eaf4ec; color:#145c2b; padding:6px 10px; font-size:11px; font-weight:800; }
        .order-meta { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; padding:16px 0; }
        .order-meta div { background:#f7faf7; border-radius:9px; padding:11px; }
        .order-meta span,.order-meta strong { display:block; }
        .order-meta span { color:#778078; font-size:11px; margin-bottom:5px; }
        .order-meta strong { color:#26372b; font-size:14px; }
        .items h3 { color:#26372b; font-size:14px; margin:5px 0 8px; }
        .items ul { list-style:none; margin:0; padding:0; }
        .items li { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px 0; border-top:1px solid #edf1ed; color:#26372b; font-size:13px; }
        .items li small { display:block; color:#778078; margin-top:4px; font-size:11px; }
        .items li > strong { white-space:nowrap; }
        .seller-note { margin-top:12px; padding:12px; border-radius:9px; background:#fff9e8; color:#554719; font-size:13px; }
        .seller-note p { margin:5px 0 0; white-space:pre-wrap; }
        @media(max-width:700px) {
          .orders-page { padding:24px 12px 42px; }
          .page-header { align-items:flex-start; flex-direction:column; }
          h1 { font-size:27px; }
          .filters { grid-template-columns:1fr; }
          .result-count { padding-bottom:0; }
          .order-meta { grid-template-columns:repeat(2,1fr); }
        }
        @media(max-width:440px) {
          .order-heading { flex-direction:column; }
          .status-stack { align-items:flex-start; text-align:left; }
          .order-meta { grid-template-columns:1fr 1fr; gap:8px; }
          .order-meta div { padding:9px; }
        }
      `}</style>
    </main>
  );
}
