// VendorOrders.jsx — Orders containing products owned by the logged-in VENDOR
import { useState, useEffect, useCallback } from 'react';
import VendorLayout from '../../components/vendor/VendorLayout';
import Toast from '../../components/Toast';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getVendorOrdersApi, updateOrderStatusApi } from '../../services/api';

const ORDER_STATUSES = ['Confirmed', 'Preparing', 'Delivered', 'Cancelled'];

export default function VendorOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [toast, setToast] = useState(null);

  const loadOrders = useCallback(() => {
    setLoading(true);
    setError('');
    getVendorOrdersApi({
      search: search.trim() || undefined,
      status: statusFilter !== 'ALL' ? statusFilter : undefined,
    })
      .then((data) => {
        setOrders(data.orders || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load incoming orders.');
        setLoading(false);
      });
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadOrders, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [loadOrders, search]);

  const handleStatusUpdate = async (order, nextStatus) => {
    try {
      const res = await updateOrderStatusApi(order._id, nextStatus);
      setOrders((prev) =>
        prev.map((o) => (o._id === order._id ? { ...o, status: res.order.status } : o))
      );
      setToast({ message: `Order ${order.orderNumber} updated to ${nextStatus}.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update order status.', type: 'error' });
    }
  };

  return (
    <VendorLayout
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search by order ID, customer, or dish..."
    >
      <div className="admin-page-head">
        <div>
          <h1>Incoming Orders</h1>
          <p>Orders containing products listed by your vendor account.</p>
        </div>
      </div>

      <div className="admin-panel">
        <div className="admin-toolbar">
          <input
            type="search"
            className="input-field admin-search-input"
            placeholder="Search by order ID, customer, or item..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input-field sort-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading vendor orders..." />
        ) : error ? (
          <div className="admin-alert admin-alert-error">❌ {error}</div>
        ) : orders.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">📦</span>
            <h3>No orders found</h3>
            <p>Orders placed for your owned products will appear here.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Your Ordered Items</th>
                  <th>Vendor Subtotal</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order._id}>
                    <td><strong>{order.orderNumber}</strong></td>
                    <td>
                      <div><strong>{order.customerName || order.user?.name || 'Student'}</strong></div>
                      <small style={{ color: 'var(--text-muted)' }}>{order.customerEmail || order.user?.email}</small>
                    </td>
                    <td>
                      {(order.vendorItems || []).map((i) => `${i.name} × ${i.qty}`).join(', ')}
                    </td>
                    <td><strong>₹{order.vendorSubtotal}</strong></td>
                    <td><small>{order.date}</small></td>
                    <td>
                      <select
                        className="sort-select"
                        value={order.status}
                        onChange={(e) => handleStatusUpdate(order, e.target.value)}
                        style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </VendorLayout>
  );
}
