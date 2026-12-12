import { cache } from 'react';
import { createClient } from '../../../lib/supabase/server';

type SellerClient = Awaited<ReturnType<typeof createClient>>;
type Workspace = NonNullable<Awaited<ReturnType<typeof getSellerWorkspace>>>;
type Inventory = { stock_quantity: number; reserved_quantity: number; available_quantity: number; low_stock_threshold: number };
type ParentOrder = { order_number: string; payment_status: string; order_status: string; razorpay_collection_state: string | null };
type OrderContext = ParentOrder & { id: string };

export type SellerListing = {
  id: string; product_id: string; sku: string | null; name: string; mrp: number | null;
  selling_price: number; status: string; inventory: Inventory | null;
};

export type WorkspaceOrder = {
  id: string; seller_order_number: string | null; status: string; created_at: string; updated_at: string;
  subtotal: number | null; commission_amount: number | null; seller_amount: number | null;
  order: ParentOrder | null;
};

export type Engagement = {
  order_count: number; wishlist_count: number; rating_count: number; average_rating: number | null;
};

export const money = (value: number | null) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2,
}).format(Number(value ?? 0));

export function sellerDay(value: string | number | Date) {
  return new Date(new Date(value).getTime() + 19800000).toISOString().slice(0, 10);
}

export const sellerDate = (value: string) => new Date(value).toLocaleDateString('en-IN', {
  dateStyle: 'medium', timeZone: 'Asia/Kolkata',
});

export const getSellerWorkspace = cache(async () => {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user || user.is_anonymous) return null;

  const { data: seller, error } = await client.from('marketplace_sellers')
    .select('id,seller_id,shop_name,owner_name,mobile,email,address,business_type,status')
    .eq('user_id', user.id).eq('status', 'ACTIVE').maybeSingle();
  if (error) throw new Error('Seller workspace could not be loaded.');
  return seller ? { client, seller, userId: user.id } : null;
});

async function readSellerRows<T>(loadPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  const size = 200;
  for (let from = 0; ; from += size) {
    const { data, error } = await loadPage(from, from + size - 1);
    if (error) throw new Error('Seller records could not be loaded.');
    if (data) rows.push(...data);
    if (!data || data.length < size) return rows;
  }
}

function firstRelated<T>(record: T | T[] | null) {
  return Array.isArray(record) ? record[0] ?? null : record;
}

export async function readSellerListings({ client, seller }: Workspace): Promise<SellerListing[]> {
  type Row = Omit<SellerListing, 'inventory'> & { marketplace_inventory: Inventory | Inventory[] | null };
  const rows = await readSellerRows<Row>((from, to) => client.from('marketplace_products')
    .select('id,product_id,sku,name,mrp,selling_price,status,marketplace_inventory(stock_quantity,reserved_quantity,available_quantity,low_stock_threshold)')
    .eq('seller_id', seller.id).order('id').range(from, to));
  return rows.map(({ marketplace_inventory, ...row }) => ({ ...row, inventory: firstRelated(marketplace_inventory) }));
}

function sellerOrderQuery(client: SellerClient, sellerId: string) {
  return client.from('marketplace_seller_orders')
    .select('id,order_id,seller_order_number,status,created_at,updated_at,subtotal,commission_amount,seller_amount')
    .eq('seller_id', sellerId).order('created_at', { ascending: false }).order('id');
}

async function readOrderContext(client: SellerClient, orderIds: string[]) {
  const ids = Array.from(new Set(orderIds));
  const orders = new Map<string, OrderContext>();
  for (let from = 0; from < ids.length; from += 100) {
    const { data, error } = await client.rpc('bodhimart_seller_order_context', { p_orders: ids.slice(from, from + 100) });
    if (error) throw new Error('Seller order status could not be loaded.');
    for (const order of (data ?? []) as OrderContext[]) orders.set(order.id, order);
  }
  return orders;
}

export async function readSellerOrders({ client, seller }: Workspace, options?: { since?: string; limit?: number }): Promise<WorkspaceOrder[]> {
  type Row = Omit<WorkspaceOrder, 'order'> & { order_id: string };
  const build = () => {
    const query = sellerOrderQuery(client, seller.id);
    return options?.since ? query.gte('created_at', options.since) : query;
  };
  let rows: Row[];
  if (options?.limit) {
    const { data, error } = await build().limit(options.limit);
    if (error) throw new Error('Seller orders could not be loaded.');
    rows = data ?? [];
  } else {
    rows = await readSellerRows<Row>((from, to) => build().range(from, to));
  }
  const orderContext = await readOrderContext(client, rows.map(({ order_id }) => order_id));
  return rows.map(({ order_id, ...row }) => ({ ...row, order: orderContext.get(order_id) ?? null }));
}

export async function readPendingOrders({ client, seller }: Workspace) {
  type Row = { id: string; status: string; order_id: string };
  const rows = await readSellerRows<Row>((from, to) => client.from('marketplace_seller_orders')
    .select('id,status,order_id').eq('seller_id', seller.id)
    .in('status', ['PLACED', 'ACCEPTED', 'CONFIRMED', 'PROCESSING', 'PACKED', 'READY', 'READY_FOR_DISPATCH', 'READY_FOR_PICKUP'])
    .order('id').range(from, to));
  const orderContext = await readOrderContext(client, rows.map(({ order_id }) => order_id));
  return rows.map(({ status, order_id }) => ({ status, orderStatus: orderContext.get(order_id)?.order_status }));
}

export async function readSellerEngagement({ client }: Workspace) {
  const { data } = await client.rpc('get_bodhimart_seller_engagement').maybeSingle<Engagement>();
  return data;
}

export function reportStart(days: number) {
  const today = Date.parse(sellerDay(Date.now()) + 'T00:00:00+05:30');
  return new Date(today - (days - 1) * 86400000).toISOString();
}

export function orderPaymentLabel(order: WorkspaceOrder) {
  if (!order.order) return 'Unavailable';
  if (order.order.payment_status === 'PAID') return order.order.razorpay_collection_state === 'PAID' ? 'Paid via Razorpay' : 'Paid';
  if (order.order.razorpay_collection_state === 'OPEN' && order.order.payment_status === 'PENDING') return 'Razorpay pending';
  return order.order.payment_status.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase());
}
