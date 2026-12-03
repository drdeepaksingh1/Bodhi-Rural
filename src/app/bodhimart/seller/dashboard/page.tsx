'use client';

import { Copy } from '../../language';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { createClient } from '../../../../lib/supabase/client';

type Seller = {
  id: string;
  seller_id: string;
  shop_name: string;
  owner_name: string;
  mobile: string | null;
  email: string | null;
  address: string | null;
  status: string;
};

type Product = {
  id: string;
  product_id: string;
  name: string;
  selling_price: number | null;
  status: string;
};

type InventoryItem = {
  product_id: string;
  stock_quantity: number;
  reserved_quantity: number;
  low_stock_threshold: number;
};

type SellerOrder = {
  id: string;
  seller_order_number: string | null;
  status: string;
  seller_amount: number | null;
  created_at: string;
};

type Engagement = {
  product_count: number;
  order_count: number;
  wishlist_count: number;
  rating_count: number;
  average_rating: number | null;
};

type Notification = {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
};

const supabase = createClient();

export default function SellerDashboardPage() {
  const [engagement, setEngagement] = useState<Engagement | null>(null);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    setEngagement(null);
    setError('');

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        setError('Please login to access the seller dashboard.');
        return;
      }

      const { data: sellerData, error: sellerError } = await supabase
        .from('marketplace_sellers')
        .select(
          'id, seller_id, shop_name, owner_name, mobile, email, address, status'
        )
        .eq('user_id', user.id)
        .maybeSingle();

      if (sellerError) throw sellerError;

      if (!sellerData) {
        setError(
          'No seller account is linked to this login. Please contact BodhiMart administration.'
        );
        return;
      }

      setSeller(sellerData);

      if (sellerData.status !== 'ACTIVE') {
        setError(
          `Your seller account is currently ${sellerData.status}. Please contact BodhiMart administration.`
        );
        return;
      }

      /*
       * Products
       *
       * IMPORTANT:
       * marketplace_products uses "name", not "product_name".
       * Stock is NOT read from this table.
       */
      const { data: productData, error: productError } = await supabase
        .from('marketplace_products')
        .select('id, product_id, name, selling_price, status')
        .eq('seller_id', sellerData.id)
        .order('created_at', { ascending: false });

      if (productError) throw productError;

      setProducts(productData || []);

      const { data: engagementData } = await supabase.rpc('get_bodhimart_seller_engagement').maybeSingle<Engagement>();
      if (engagementData) setEngagement(engagementData);

      /*
       * Inventory is keyed by product_id, not seller_id.
       */
      const productIds = (productData || []).map((product) => product.id);
      if (productIds.length === 0) {
        setInventory([]);
      } else {
        const { data: inventoryData, error: inventoryError } =
          await supabase
            .from('marketplace_inventory')
            .select('product_id, stock_quantity, reserved_quantity, low_stock_threshold')
            .in('product_id', productIds);

        if (inventoryError) {
          console.warn('Inventory could not be loaded:', inventoryError.message);
          setInventory([]);
        } else {
          setInventory(inventoryData || []);
        }
      }

      /*
       * Seller orders
       */
      const { data: orderData, error: orderError } = await supabase
        .from('marketplace_seller_orders')
        .select(
          'id, seller_order_number, status, seller_amount, created_at'
        )
        .eq('seller_id', sellerData.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (orderError) {
        console.warn('Seller orders could not be loaded:', orderError.message);
        setOrders([]);
      } else {
        setOrders(orderData || []);
      }

      /*
       * Notifications
       */
      const { data: notificationData, error: notificationError } =
        await supabase
          .from('marketplace_notifications')
          .select('id, title, message, is_read, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(10);

      if (notificationError) {
        console.warn(
          'Notifications could not be loaded:',
          notificationError.message
        );
        setNotifications([]);
      } else {
        setNotifications(notificationData || []);
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Unable to load seller dashboard.');
    } finally {
      setLoading(false);
    }
  }

  const inventoryMap = useMemo(() => {
    const map: Record<string, number> = {};

    for (const item of inventory) {
      const possibleQuantity =
        Number(item.stock_quantity || 0) - Number(item.reserved_quantity || 0);

      map[item.product_id] = Math.max(0, Number(possibleQuantity || 0));
    }

    return map;
  }, [inventory]);

  const summary = useMemo(() => {
    const newOrders = orders.filter(
      (order) =>
        order.status === 'PLACED' ||
        order.status === 'ACCEPTED'
    ).length;

    const processingOrders = orders.filter(
      (order) =>
        order.status === 'PROCESSING' ||
        order.status === 'PACKED'
    ).length;

    const readyOrders = orders.filter(
      (order) =>
        order.status === 'READY_FOR_DISPATCH' ||
        order.status === 'READY'
    ).length;

    const deliveredOrders = orders.filter(
      (order) => order.status === 'DELIVERED'
    ).length;

    const totalSales = orders
      .filter((order) => order.status === 'DELIVERED')
      .reduce(
        (sum, order) => sum + Number(order.seller_amount || 0),
        0
      );

    const unreadNotifications = notifications.filter(
      (notification) => !notification.is_read
    ).length;

    const stockValues = products.map(
      (product) => inventoryMap[product.id] ?? inventoryMap[product.product_id] ?? 0
    );

    const lowStockProducts = stockValues.filter(
      (quantity) => quantity > 0 && quantity <= 10
    ).length;

    const outOfStockProducts = stockValues.filter(
      (quantity) => quantity <= 0
    ).length;

    return {
      newOrders,
      processingOrders,
      readyOrders,
      deliveredOrders,
      totalSales,
      unreadNotifications,
      lowStockProducts,
      outOfStockProducts,
    };
  }, [orders, products, notifications, inventoryMap]);

  if (loading) {
    return (
      <main className="seller-page">
        <div className="seller-container">
          <div className="loading-card">
            <div className="loading-spinner">⟳</div>
            <h2>Loading Seller Dashboard</h2>
            <p>Please wait...</p>
          </div>
        </div>

        <style jsx>{`
          .seller-page {
            min-height: 70vh;
            background: #f9f4e8;
            padding: 50px 20px;
          }

          .seller-hero {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 16px;
          padding: 16px;
          border: 1px solid #fed7aa;
          border-radius: 14px;
          background: #fff7ed;
          color: #9a3412;
        }

        .seller-hero h2 {
          max-width: 23ch;
          font-size: clamp(1.1rem, 3vw, 1.5rem);
          font-weight: 800;
        }

        .seller-hero :global(img) {
          width: clamp(100px, 26vw, 176px);
          height: clamp(80px, 19vw, 110px);
          border-radius: 12px;
          object-fit: cover;
        }

        .workspace {
          margin-bottom: 16px;
          padding: 14px;
          border-radius: 14px;
          background: #e8f5e9;
        }

        .workspace h2 {
          margin-bottom: 10px;
          color: #175735;
          font-size: 1rem;
          font-weight: 800;
        }

        .workspace .quick-actions {
          margin-bottom: 0;
        }

        .seller-container {
            max-width: 1200px;
            margin: 0 auto;
          }

          .loading-card {
            background: white;
            border-radius: 18px;
            padding: 65px 20px;
            text-align: center;
            box-shadow: 0 4px 18px rgba(0, 0, 0, 0.06);
          }

          .loading-spinner {
            font-size: 35px;
            color: #145c2b;
            margin-bottom: 12px;
          }

          .loading-card h2 {
            color: #173d24;
            margin: 0;
          }

          .loading-card p {
            color: #777;
          }
        `}</style>
      </main>
    );
  }

  if (error) {
    return (
      <main className="seller-page">
        <div className="seller-container">
          <div className="error-card">
            <div className="error-icon">!</div>

            <h2>Seller Dashboard</h2>

            <p>{error}</p>

            <div className="error-actions">
              <button type="button" onClick={loadDashboard}>
                <Copy en="Retry" hi="फिर कोशिश करें" />
              </button>

              <Link href="/bodhimart/seller/status">
                <Copy en="Check application status" hi="आवेदन की स्थिति देखें" />
              </Link>

              <Link href="/bodhimart">
                <Copy en="Back to BodhiMart" hi="BodhiMart पर लौटें" />
              </Link>
            </div>
          </div>
        </div>

        <style jsx>{`
          .seller-page {
            min-height: 70vh;
            background: #f5f8f5;
            padding: 40px 20px;
          }

          .seller-container {
            max-width: 1200px;
            margin: 0 auto;
          }

          .error-card {
            max-width: 620px;
            margin: 40px auto;
            background: white;
            border-radius: 18px;
            padding: 45px 30px;
            text-align: center;
            box-shadow: 0 4px 18px rgba(0, 0, 0, 0.07);
          }

          .error-icon {
            width: 48px;
            height: 48px;
            margin: 0 auto 15px;
            border-radius: 50%;
            background: #fff3cd;
            color: #856404;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 26px;
            font-weight: 800;
          }

          .error-card h2 {
            color: #145c2b;
            margin: 0 0 10px;
          }

          .error-card p {
            color: #666;
            line-height: 1.6;
          }

          .error-actions {
            display: flex;
            justify-content: center;
            gap: 12px;
            margin-top: 25px;
            flex-wrap: wrap;
          }

          .error-actions button,
          .error-actions a {
            border: 0;
            border-radius: 9px;
            padding: 11px 18px;
            cursor: pointer;
            text-decoration: none;
            font-weight: 700;
          }

          .error-actions button {
            background: #145c2b;
            color: white;
          }

          .error-actions a {
            background: #edf4ef;
            color: #145c2b;
          }
        `}</style>
      </main>
    );
  }

  if (!seller) return null;

  return (
    <main className="seller-page">
      <div className="seller-container">

        {/* HEADER */}
        <section className="dashboard-header">
          <div>
            <div className="eyebrow">BodhiMart Seller</div>

            <h1>Dashboard</h1>

            <p>
              Manage your shop, products, inventory and customer orders
              from one place.
            </p>
          </div>

          <div className="header-actions">
            <Link
              href="/bodhimart"
              className="secondary-btn"
            >
              <Copy en="View BodhiMart" hi="BodhiMart देखें" />
            </Link>

            <button
              type="button"
              onClick={loadDashboard}
              className="refresh-btn"
            >
              ↻ Refresh
            </button>
          </div>
        </section>

        <section className="seller-hero">
          <h2><Copy en="Grow your rural business with BodhiMart" hi="BodhiMart के साथ अपना ग्रामीण व्यवसाय बढ़ाएँ" /></h2>
          <Image src="/branding/bodhi-rural-hero-v2.webp" width={176} height={110} alt="" />
        </section>

        {/* SELLER PROFILE */}
        <section className="seller-profile-card">
          <div className="shop-avatar">
            {seller.shop_name?.charAt(0)?.toUpperCase() || 'B'}
          </div>

          <div className="seller-info">
            <div className="shop-title-row">
              <h2>{seller.shop_name}</h2>

              <span className="active-badge">
                {seller.status}
              </span>
            </div>

            <p>
              Owner: <strong>{seller.owner_name}</strong>
            </p>

            <div className="seller-meta">
              <span>
                <strong>Seller ID:</strong> {seller.seller_id}
              </span>

              {seller.mobile && (
                <span>
                  <strong>Mobile:</strong> {seller.mobile}
                </span>
              )}

              {seller.email && (
                <span>
                  <strong>Email:</strong> {seller.email}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* QUICK ACTIONS */}
        <section className="workspace">
          <h2><Copy en="Workspace Management" hi="कार्यस्थल प्रबंधन" /></h2>
          <div className="quick-actions">

          <Link
            href="/bodhimart/seller/products"
            className="quick-card"
          >
            <span className="quick-icon">📦</span>

            <span>
              <strong><Copy en="My Products" hi="मेरे उत्पाद" /></strong>
              <small>Manage products</small>
            </span>
          </Link>

          <Link
            href="/bodhimart/seller/products/add"
            className="quick-card"
          >
            <span className="quick-icon">➕</span>

            <span>
              <strong>Add Product</strong>
              <small>Add a new product</small>
            </span>
          </Link>

          <Link
            href="/bodhimart/seller/inventory"
            className="quick-card"
          >
            <span className="quick-icon">📊</span>

            <span>
              <strong>Inventory</strong>
              <small>Manage stock</small>
            </span>
          </Link>

          <Link
            href="/bodhimart/seller/orders"
            className="quick-card"
          >
            <span className="quick-icon">🛍️</span>

            <span>
              <strong><Copy en="Orders" hi="ऑर्डर" /></strong>
              <small>Manage customer orders</small>
            </span>
          </Link>

          <Link href="/bodhimart/seller/sales" className="quick-card">
            <span className="quick-icon">💰</span>
            <span><strong>Sales</strong><small>Review delivered sales</small></span>
          </Link>

          <Link href="/bodhimart/seller/shop" className="quick-card">
            <span className="quick-icon">🏪</span>
            <span><strong>My Shop</strong><small>Manage your shop profile</small></span>
          </Link>

          </div>
        </section>

        {/* SUMMARY */}
        <section className="stats-grid">

          <div className="stat-card">
            <span className="stat-icon">📦</span>

            <div>
              <strong>{engagement?.product_count ?? products.length}</strong>
              <span>Total Products</span>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-icon">🆕</span>

            <div>
              <strong>{summary.newOrders}</strong>
              <span>New Orders</span>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-icon">⚙️</span>

            <div>
              <strong>{summary.processingOrders}</strong>
              <span>Processing</span>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-icon">🚚</span>

            <div>
              <strong>{summary.readyOrders}</strong>
              <span>Ready for Dispatch</span>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-icon">✅</span>

            <div>
              <strong>{summary.deliveredOrders}</strong>
              <span>Delivered</span>
            </div>
          </div>

          <div className="stat-card">
            <span className="stat-icon">💰</span>

            <div>
              <strong>
                ₹
                {summary.totalSales.toLocaleString('en-IN', {
                  maximumFractionDigits: 2,
                })}
              </strong>

              <span><Copy en="Delivered Sales · latest 100 orders" hi="प्राप्त ऑर्डर की बिक्री · नवीनतम 100 ऑर्डर" /></span>
            </div>
          </div>

        </section>

        {engagement && (
          <section className="stats-grid" aria-label="Product engagement">
            <div className="stat-card"><div><strong>{engagement.order_count}</strong><span><Copy en="Total seller orders" hi="कुल विक्रेता ऑर्डर" /></span></div></div>
            <div className="stat-card"><div><strong>{engagement.wishlist_count}</strong><span><Copy en="Current wishlist saves" hi="विशलिस्ट में सहेजे गए उत्पाद" /></span></div></div>
            <div className="stat-card"><div><strong>{engagement.average_rating === null ? '—' : `${engagement.average_rating}/5`}</strong>
              <span>{engagement.rating_count} <Copy en="verified customer ratings" hi="सत्यापित ग्राहक रेटिंग" /></span></div></div>
          </section>
        )}

        {/* MAIN CONTENT */}
        <section className="content-grid">

          {/* ORDERS */}
          <div className="panel">

            <div className="panel-header">
              <div>
                <h2>Recent Orders</h2>
                <p>Your latest seller orders</p>
              </div>

              <Link href="/bodhimart/seller/orders">
                <Copy en="View All" hi="सभी देखें" />
              </Link>
            </div>

            {orders.length === 0 ? (
              <div className="empty-state">
                <div>🛍️</div>

                <h3><Copy en="No orders yet" hi="अभी कोई ऑर्डर नहीं है" /></h3>

                <p>
                  New customer orders will appear here when customers
                  purchase your products.
                </p>
              </div>
            ) : (
              <div className="orders-list">

                {orders.slice(0, 6).map((order) => (
                  <div className="order-row" key={order.id}>

                    <div>
                      <strong>
                        {order.seller_order_number ||
                          order.id.slice(0, 8)}
                      </strong>

                      <small>
                        {new Date(
                          order.created_at
                        ).toLocaleDateString('en-IN')}
                      </small>
                    </div>

                    <span className="status">
                      {order.status.replaceAll('_', ' ')}
                    </span>

                    <strong>
                      ₹
                      {Number(
                        order.seller_amount || 0
                      ).toLocaleString('en-IN')}
                    </strong>

                  </div>
                ))}

              </div>
            )}

          </div>

          {/* INVENTORY */}
          <div className="panel">

            <div className="panel-header">
              <div>
                <h2>Inventory</h2>
                <p>Stock information for your products</p>
              </div>

              <Link href="/bodhimart/seller/inventory">
                <Copy en="Manage" hi="प्रबंधित करें" />
              </Link>
            </div>

            <div className="inventory-summary">

              <div className="inventory-box">
                <strong>{inventory.length}</strong>
                <span>Inventory Records</span>
              </div>

              <div className="inventory-box warning">
                <strong>{summary.lowStockProducts}</strong>
                <span>Low Stock</span>
              </div>

              <div className="inventory-box danger">
                <strong>{summary.outOfStockProducts}</strong>
                <span><Copy en="Out of Stock" hi="स्टॉक खत्म" /></span>
              </div>

            </div>

            {products.length === 0 ? (
              <div className="empty-small">
                <p>No products added yet.</p>

                <Link href="/bodhimart/seller/products/add">
                  Add your first product →
                </Link>
              </div>
            ) : (
              <div className="product-list">

                {products.slice(0, 6).map((product) => {

                  const stock =
                    inventoryMap[product.id] ??
                    inventoryMap[product.product_id] ??
                    0;

                  return (
                    <div
                      className="product-row"
                      key={product.id}
                    >

                      <div>
                        <strong>{product.name}</strong>

                        <small>
                          {product.product_id}
                        </small>
                      </div>

                      <div className="product-right">

                        <span
                          className={
                            stock <= 0
                              ? 'stock-danger'
                              : stock <= 10
                              ? 'stock-warning'
                              : 'stock-good'
                          }
                        >
                          {stock} stock
                        </span>

                        <small>
                          ₹
                          {Number(
                            product.selling_price || 0
                          ).toLocaleString('en-IN')}
                        </small>

                      </div>

                    </div>
                  );
                })}

              </div>
            )}

          </div>

        </section>

        {/* NOTIFICATIONS */}
        <section className="panel notifications-panel">

          <div className="panel-header">

            <div>
              <h2>Notifications</h2>

              <p>
                {summary.unreadNotifications > 0
                  ? `${summary.unreadNotifications} unread notification${
                      summary.unreadNotifications > 1
                        ? 's'
                        : ''
                    }`
                  : 'You are all caught up'}
              </p>
            </div>

            <Link href="/bodhimart/seller/notifications">
              <Copy en="View All" hi="सभी देखें" />
            </Link>

          </div>

          {notifications.length === 0 ? (
            <div className="empty-small">
              <p>No notifications available.</p>
            </div>
          ) : (
            <div className="notification-list">

              {notifications.slice(0, 5).map(
                (notification) => (
                  <div
                    className={`notification ${
                      !notification.is_read
                        ? 'unread'
                        : ''
                    }`}
                    key={notification.id}
                  >

                    <div className="notification-dot" />

                    <div>
                      <strong>
                        {notification.title}
                      </strong>

                      <p>
                        {notification.message}
                      </p>

                      <small>
                        {new Date(
                          notification.created_at
                        ).toLocaleString('en-IN')}
                      </small>
                    </div>

                  </div>
                )
              )}

            </div>
          )}

        </section>

        {/* SELLER MENU */}
        <section className="seller-menu">

          <Link href="/bodhimart/seller/shop">
            🏪 My Shop
          </Link>

          <Link href="/bodhimart/seller/products">
            📦 Products
          </Link>

          <Link href="/bodhimart/seller/products/add">
            ➕ Add Product
          </Link>

          <Link href="/bodhimart/seller/inventory">
            📊 Inventory
          </Link>

          <Link href="/bodhimart/seller/orders">
            🛍️ Orders
          </Link>

          <Link href="/bodhimart/seller/returns">
            ↩️ Returns
          </Link>

          <Link href="/bodhimart/seller/sales">
            💰 Sales
          </Link>

          <Link href="/bodhimart/seller/notifications">
            🔔 Notifications
          </Link>

        </section>

      </div>

      <style jsx>{`

        .seller-page {
          min-height: 80vh;
          background: #f5f8f5;
          padding: 35px 20px 60px;
        }

        .seller-container {
          max-width: 1250px;
          margin: 0 auto;
        }

        .dashboard-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          gap: 25px;
          margin-bottom: 24px;
        }

        .eyebrow {
          color: #145c2b;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 1.5px;
          margin-bottom: 7px;
        }

        .dashboard-header h1 {
          margin: 0;
          font-size: 34px;
          color: #153b23;
        }

        .dashboard-header p {
          margin: 8px 0 0;
          color: #657066;
        }

        .header-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .secondary-btn,
        .refresh-btn {
          border: 0;
          text-decoration: none;
          padding: 11px 17px;
          border-radius: 9px;
          font-weight: 700;
          cursor: pointer;
        }

        .secondary-btn {
          background: white;
          color: #145c2b;
          border: 1px solid #d8e3da;
        }

        .refresh-btn {
          background: #145c2b;
          color: white;
        }

        .seller-profile-card {
          display: flex;
          align-items: center;
          gap: 18px;
          background: white;
          border-radius: 17px;
          padding: 22px;
          margin-bottom: 20px;
          box-shadow: 0 4px 18px rgba(0, 0, 0, 0.05);
        }

        .shop-avatar {
          width: 65px;
          height: 65px;
          flex: 0 0 65px;
          border-radius: 16px;
          background: #145c2b;
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 27px;
          font-weight: 800;
        }

        .seller-info {
          min-width: 0;
          flex: 1;
        }

        .shop-title-row {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .shop-title-row h2 {
          margin: 0;
          color: #173d24;
          font-size: 22px;
        }

        .active-badge {
          background: #e5f6ea;
          color: #137333;
          border-radius: 30px;
          padding: 5px 10px;
          font-size: 11px;
          font-weight: 800;
        }

        .seller-info p {
          margin: 6px 0 10px;
          color: #68736b;
        }

        .seller-meta {
          display: flex;
          gap: 18px;
          flex-wrap: wrap;
          color: #59645c;
          font-size: 13px;
        }

        .quick-actions {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 14px;
          margin-bottom: 20px;
        }

        .quick-card {
          display: flex;
          align-items: center;
          gap: 13px;
          background: white;
          border-radius: 14px;
          padding: 17px;
          text-decoration: none;
          color: #173d24;
          border: 1px solid #e2e9e3;
          transition: 0.2s ease;
        }

        .quick-card:hover {
          transform: translateY(-2px);
          border-color: #b9d0bd;
        }

        .quick-icon {
          width: 42px;
          height: 42px;
          border-radius: 11px;
          background: #eef6ef;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
        }

        .quick-card strong,
        .quick-card small {
          display: block;
        }

        .quick-card small {
          margin-top: 3px;
          color: #788178;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 12px;
          margin-bottom: 20px;
        }

        .stat-card {
          background: white;
          border-radius: 14px;
          padding: 17px 13px;
          display: flex;
          gap: 10px;
          align-items: center;
          border: 1px solid #e4eae5;
        }

        .stat-icon {
          font-size: 20px;
        }

        .stat-card strong,
        .stat-card span {
          display: block;
        }

        .stat-card strong {
          font-size: 21px;
          color: #173d24;
        }

        .stat-card div span {
          color: #737b75;
          font-size: 12px;
          margin-top: 3px;
        }

        .content-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 18px;
          margin-bottom: 18px;
        }

        .panel {
          background: white;
          border-radius: 16px;
          border: 1px solid #e2e9e3;
          overflow: hidden;
        }

        .panel-header {
          padding: 19px 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          border-bottom: 1px solid #edf1ed;
        }

        .panel-header h2 {
          margin: 0;
          color: #173d24;
          font-size: 18px;
        }

        .panel-header p {
          margin: 4px 0 0;
          color: #7a827b;
          font-size: 12px;
        }

        .panel-header a {
          color: #145c2b;
          text-decoration: none;
          font-size: 13px;
          font-weight: 800;
        }

        .empty-state {
          text-align: center;
          padding: 40px 25px;
          color: #6f786f;
        }

        .empty-state > div {
          font-size: 34px;
        }

        .empty-state h3 {
          color: #334438;
          margin: 10px 0 5px;
        }

        .empty-state p {
          margin: 0;
          font-size: 13px;
          line-height: 1.5;
        }

        .orders-list,
        .product-list {
          padding: 5px 20px 12px;
        }

        .order-row,
        .product-row {
          display: grid;
          grid-template-columns: 1fr auto auto;
          align-items: center;
          gap: 15px;
          padding: 14px 0;
          border-bottom: 1px solid #edf1ed;
        }

        .product-row {
          grid-template-columns: 1fr auto;
        }

        .order-row:last-child,
        .product-row:last-child {
          border-bottom: 0;
        }

        .order-row strong,
        .order-row small,
        .product-row strong,
        .product-row small {
          display: block;
        }

        .order-row strong,
        .product-row strong {
          color: #334238;
          font-size: 13px;
        }

        .order-row small,
        .product-row small {
          margin-top: 3px;
          color: #899189;
          font-size: 11px;
        }

        .status {
          padding: 5px 8px;
          border-radius: 20px;
          background: #eef2ef;
          color: #536057;
          font-size: 10px;
          font-weight: 800;
          white-space: nowrap;
        }

        .inventory-summary {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          padding: 17px 20px 5px;
        }

        .inventory-box {
          background: #eef6ef;
          border-radius: 11px;
          padding: 14px;
          color: #145c2b;
        }

        .inventory-box strong,
        .inventory-box span {
          display: block;
        }

        .inventory-box strong {
          font-size: 25px;
        }

        .inventory-box span {
          margin-top: 2px;
          font-size: 12px;
        }

        .inventory-box.warning {
          background: #fff8e6;
          color: #8a6500;
        }

        .inventory-box.danger {
          background: #fff0f0;
          color: #a33131;
        }

        .product-right {
          text-align: right;
        }

        .stock-good,
        .stock-warning,
        .stock-danger {
          display: block;
          font-size: 12px;
          font-weight: 800;
        }

        .stock-good {
          color: #16823a;
        }

        .stock-warning {
          color: #a06b00;
        }

        .stock-danger {
          color: #b32b2b;
        }

        .empty-small {
          padding: 24px 20px;
          color: #707970;
          font-size: 13px;
        }

        .empty-small p {
          margin: 0 0 8px;
        }

        .empty-small a {
          color: #145c2b;
          font-weight: 800;
          text-decoration: none;
        }

        .notifications-panel {
          margin-bottom: 18px;
        }

        .notification-list {
          padding: 4px 20px 10px;
        }

        .notification {
          display: flex;
          gap: 12px;
          padding: 14px 0;
          border-bottom: 1px solid #edf1ed;
        }

        .notification:last-child {
          border-bottom: 0;
        }

        .notification-dot {
          width: 8px;
          height: 8px;
          flex: 0 0 8px;
          margin-top: 6px;
          border-radius: 50%;
          background: transparent;
        }

        .notification.unread .notification-dot {
          background: #145c2b;
        }

        .notification strong {
          color: #334238;
          font-size: 13px;
        }

        .notification p {
          margin: 4px 0;
          color: #687269;
          font-size: 12px;
        }

        .notification small {
          color: #929992;
          font-size: 10px;
        }

        .seller-menu {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
        }

        .seller-menu a {
          background: white;
          border: 1px solid #e1e8e2;
          border-radius: 11px;
          padding: 13px;
          text-decoration: none;
          color: #3c4a40;
          font-size: 13px;
          font-weight: 700;
          text-align: center;
        }

        .seller-menu a:hover {
          border-color: #b6ccb9;
          color: #145c2b;
        }

        @media (max-width: 1050px) {
          .stats-grid {
            grid-template-columns: repeat(3, 1fr);
          }

          .quick-actions {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 750px) {
          .dashboard-header {
            align-items: flex-start;
            flex-direction: column;
          }

          .dashboard-header h1 {
            font-size: 28px;
          }

          .seller-profile-card {
            align-items: flex-start;
          }

          .content-grid {
            grid-template-columns: 1fr;
          }

          .stats-grid {
            grid-template-columns: repeat(2, 1fr);
          }

          .seller-menu {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 520px) {
          .seller-page {
            padding: 25px 12px 45px;
          }

          .quick-actions {
            grid-template-columns: 1fr;
          }

          .stats-grid {
            grid-template-columns: 1fr 1fr;
          }

          .seller-profile-card {
            padding: 16px;
          }

          .shop-avatar {
            width: 50px;
            height: 50px;
            flex-basis: 50px;
          }

          .seller-meta {
            flex-direction: column;
            gap: 5px;
          }

          .order-row {
            grid-template-columns: 1fr auto;
          }

          .order-row > strong:last-child {
            grid-column: 1 / -1;
          }

          .inventory-summary {
            grid-template-columns: 1fr;
          }
        }

      `}</style>
    </main>
  );
}
