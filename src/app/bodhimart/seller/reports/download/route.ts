import { getSellerWorkspace, orderPaymentLabel, readSellerListings, readSellerOrders, reportStart } from '../../workspace-data';

type Cell = string | number | null | undefined;

function csvCell(value: Cell) {
  const text = String(value ?? '');
  const safe = typeof value === 'string' && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export async function GET(request: Request) {
  const workspace = await getSellerWorkspace();
  if (!workspace) return new Response('An active seller account is required.', { status: 403 });
  const params = new URL(request.url).searchParams;
  const type = params.get('type');
  if (!type || !['listings', 'inventory', 'orders', 'payments'].includes(type)) {
    return new Response('Choose a valid report.', { status: 400 });
  }

  try {
    let rows: Cell[][];
    if (type === 'listings' || type === 'inventory') {
      const listings = await readSellerListings(workspace);
      rows = type === 'listings'
        ? [['Product ID', 'SKU', 'Name', 'MRP (INR)', 'Selling price (INR)', 'Status'],
           ...listings.map((row) => [row.product_id, row.sku, row.name, row.mrp, row.selling_price, row.status])]
        : [['Product ID', 'SKU', 'Name', 'On hand', 'Reserved', 'Available', 'Low stock threshold'],
           ...listings.map((row) => [row.product_id, row.sku, row.name, row.inventory?.stock_quantity, row.inventory?.reserved_quantity,
             row.inventory?.available_quantity, row.inventory?.low_stock_threshold])];
    } else {
      const requestedDays = params.get('days') ?? '30';
      if (!['1', '7', '30', '90'].includes(requestedDays)) return new Response('Choose a valid date range.', { status: 400 });
      const orders = await readSellerOrders(workspace, { since: reportStart(Number(requestedDays)) });
      rows = type === 'orders'
        ? [['Seller order', 'Order date (UTC)', 'Seller status', 'Marketplace status', 'Subtotal (INR)'],
           ...orders.map((row) => [row.seller_order_number ?? row.id, row.created_at, row.status, row.order?.order_status, row.subtotal])]
        : [['Seller order', 'Order date (UTC)', 'Seller status', 'Marketplace status', 'Buyer payment', 'Commission (INR)', 'Seller share (INR)'],
           ...orders.map((row) => [row.seller_order_number ?? row.id, row.created_at, row.status, row.order?.order_status, orderPaymentLabel(row), row.commission_amount, row.seller_amount])];
    }

    return new Response('\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="bodhimart-' + type + '.csv"',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Could not generate this seller report. Try again.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
