// AdminOrders.jsx — View, search, filter, inspect, and update food & grocery orders
import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import Modal from '../../components/Modal';
import Toast from '../../components/Toast';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAdminOrdersApi, updateAdminOrderStatusApi } from '../../services/api';

const ORDER_STATUSES = ['Confirmed', 'Preparing', 'Delivered', 'Cancelled'];

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [toast, setToast] = useState(null);

  const loadOrders = useCallback(() => {
    setLoading(true);
    setError('');
    getAdminOrdersApi({
      search: search.trim() || undefined,
      type: typeFilter !== 'ALL' ? typeFilter : undefined,
      status: statusFilter !== 'ALL' ? statusFilter : undefined,
      limit: 100,
    })
      .then((data) => {
        setOrders(data.orders || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load orders.');
        setLoading(false);
      });
  }, [search, typeFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadOrders, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [loadOrders, search]);

  const handleStatusChange = async (order, nextStatus) => {
    try {
      const data = await updateAdminOrderStatusApi(order._id, nextStatus);
      setOrders((prev) => prev.map((o) => (o._id === order._id ? data.order : o)));
      if (selectedOrder?._id === order._id) setSelectedOrder(data.order);
      setToast({ message: `Order ${order.orderNumber} updated to ${nextStatus}.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update status.', type: 'error' });
    }
  };

  return (
    <AdminLayout
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search by order ID, student name, or email..."
    >
      <div className="admin-page-head">
        <div>
          <h1>Order Management</h1>
          <p>View and manage all student food & grocery orders stored in MongoDB.</p>
        </div>
      </div>

      <div className="admin-panel">
        <div className="admin-toolbar">
          <input
            type="search"
            className="input-field admin-search-input"
            placeholder="Search by order ID, student name, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input-field sort-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by order type"
          >
            <option value="ALL">All Types</option>
            <option value="food">Food Orders</option>
            <option value="grocery">Grocery Orders</option>
          </select>
          <select
            className="input-field sort-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by order status"
          >
            <option value="ALL">All Statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading orders..." />
        ) : error ? (
          <div className="admin-alert admin-alert-error">❌ {error}</div>
        ) : orders.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">📦</span>
            <h3>No orders found</h3>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Ordered Products &amp; Qty</th>
                  <th>Total</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const customerName = order.customerName || order.user?.name || 'Student';
                  const customerEmail = order.customerEmail || order.user?.email || '—';
                  const customerPhone = order.customerPhone || order.user?.phone || '';
                  const totalQty = order.items?.reduce((sum, i) => sum + i.qty, 0) || 0;
                  const productsPreview = (order.items || [])
                    .slice(0, 2)
                    .map((i) => `${i.name} × ${i.qty}`)
                    .join(', ');
                  const extraCount = (order.items?.length || 0) - 2;

                  return (
                    <tr key={order._id}>
                      <td><strong>{order.orderNumber}</strong></td>
                      <td>
                        <div><strong>{customerName}</strong></div>
                        <small style={{ color: 'var(--text-muted)', display: 'block' }}>{customerEmail}</small>
                        <small style={{ color: 'var(--text-muted)', display: 'block' }}>
                          {customerPhone ? `📞 ${customerPhone}` : '📞 —'}
                        </small>
                      </td>
                      <td>
                        <span className={`badge ${order.type === 'food' ? 'badge-danger' : 'badge-success'}`}>
                          {order.type}
                        </span>
                      </td>
                      <td>
                        <div>{productsPreview || '—'}{extraCount > 0 ? ` +${extraCount} more` : ''}</div>
                        <small style={{ color: 'var(--text-muted)' }}>Total Qty: {totalQty}</small>
                      </td>
                      <td><strong>₹{order.total}</strong></td>
                      <td><small>{order.date}</small></td>
                      <td>
                        <select
                          className="sort-select"
                          value={order.status}
                          onChange={(e) => handleStatusChange(order, e.target.value)}
                          aria-label={`Update status for ${order.orderNumber}`}
                          style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => setSelectedOrder(order)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Details Modal */}
      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={`📦 Order ${selectedOrder?.orderNumber || ''}`}
      >
        {selectedOrder && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="rate-order-meta">
              <strong>Customer: {selectedOrder.customerName || selectedOrder.user?.name || 'Student'}</strong>
              <span>Customer ID: {selectedOrder.customerId || selectedOrder.user?._id || '—'}</span>
              <span>Email: {selectedOrder.customerEmail || selectedOrder.user?.email || '—'}</span>
              <span>Phone: {selectedOrder.customerPhone || selectedOrder.user?.phone || '—'}</span>
              <span>College: {selectedOrder.customerCollege || selectedOrder.user?.college || '—'}</span>
              <span>Order ID: {selectedOrder.orderNumber} ({selectedOrder._id})</span>
              <span>Type: {selectedOrder.type === 'food' ? 'EliteEats (Food)' : 'EliteMart (Grocery)'}</span>
              <span>Date: {selectedOrder.date}</span>
              <span>Status: {selectedOrder.status}</span>
            </div>

            <div>
              <h4 style={{ marginBottom: '8px' }}>Ordered Items</h4>
              {selectedOrder.items?.map((item, idx) => (
                <div key={`${item.itemId}-${idx}`} className="admin-notif-item" style={{ gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {item.image && <img src={item.image} alt={item.name} className="admin-thumb" />}
                    <div>
                      <div><strong>{item.name}</strong> × {item.qty}</div>
                      <small style={{ color: 'var(--text-muted)' }}>
                        ₹{item.price} each{item.restaurantName ? ` · ${item.restaurantName}` : item.category ? ` · ${item.category}` : ''}
                      </small>
                    </div>
                  </div>
                  <strong>₹{item.price * item.qty}</strong>
                </div>
              ))}
              <div className="admin-notif-item">
                <span>Delivery Fee</span>
                <strong>₹{selectedOrder.deliveryFee ?? 0}</strong>
              </div>
              <div className="admin-notif-item" style={{ fontWeight: 800 }}>
                <span>Grand Total</span>
                <strong>₹{selectedOrder.total}</strong>
              </div>
            </div>

            {selectedOrder.rating && (
              <div className="rate-order-meta">
                <strong>Customer Rating: {'★'.repeat(selectedOrder.rating)} ({selectedOrder.rating}/5)</strong>
                {selectedOrder.review && <span>“{selectedOrder.review}”</span>}
              </div>
            )}
          </div>
        )}
      </Modal>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </AdminLayout>
  );
}
