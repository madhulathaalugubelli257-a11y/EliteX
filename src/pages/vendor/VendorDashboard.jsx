// VendorDashboard.jsx — Vendor-scoped metrics & recent orders containing vendor products
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import VendorLayout from '../../components/vendor/VendorLayout';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getVendorDashboardApi } from '../../services/api';

export default function VendorDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getVendorDashboardApi()
      .then((res) => {
        if (active) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Failed to load vendor dashboard.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const summary = data?.summary || {};
  const cards = [
    { label: 'My Food Listings', value: summary.myFoodCount ?? 0, icon: '🍱' },
    { label: 'My Grocery Listings', value: summary.myGroceryCount ?? 0, icon: '🛒' },
    { label: 'Pending Orders', value: summary.pendingOrdersCount ?? 0, icon: '⏳' },
    { label: 'Units Sold', value: summary.totalUnitsSold ?? 0, icon: '📦' },
    { label: 'My Sales Revenue', value: `₹${(summary.vendorRevenue ?? 0).toLocaleString('en-IN')}`, icon: '💰' },
    { label: 'Low Stock Products', value: summary.lowStockCount ?? 0, icon: '⚠️' },
  ];

  return (
    <VendorLayout>
      <div className="admin-page-head">
        <div>
          <h1>Vendor Dashboard</h1>
          <p>Manage your own EliteEats &amp; EliteMart products and track associated orders.</p>
        </div>
        <div className="admin-row-actions">
          <Link to="/vendor/foods" className="btn btn-secondary btn-sm">Manage Foods</Link>
          <Link to="/vendor/orders" className="btn btn-primary btn-sm">Incoming Orders →</Link>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner message="Loading vendor metrics..." />
      ) : error ? (
        <div className="admin-alert admin-alert-error">❌ {error}</div>
      ) : (
        <>
          <div className="admin-kpi-grid">
            {cards.map((c) => (
              <div key={c.label} className="admin-kpi-card">
                <div className="admin-kpi-top">
                  <span className="admin-kpi-label">{c.label}</span>
                  <span className="admin-kpi-icon">{c.icon}</span>
                </div>
                <div className="admin-kpi-value">{c.value}</div>
              </div>
            ))}
          </div>

          <div className="admin-panel" style={{ marginTop: '20px' }}>
            <div className="admin-panel-head">
              <h2>Recent Orders for Your Products</h2>
              <Link to="/vendor/orders" className="btn btn-sm btn-secondary">View All →</Link>
            </div>
            {(data?.recentOrders || []).length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">📦</span>
                <h3>No orders for your products yet</h3>
                <p>Add food or grocery products in your vendor catalog to start receiving orders.</p>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Your Items</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentOrders.map((ord) => (
                      <tr key={ord._id}>
                        <td><strong>{ord.orderNumber}</strong></td>
                        <td>{ord.customerName || 'Student'}</td>
                        <td>{(ord.vendorItems || []).map((i) => `${i.name} × ${i.qty}`).join(', ')}</td>
                        <td><span className="badge badge-primary">{ord.status}</span></td>
                        <td><small>{ord.date}</small></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </VendorLayout>
  );
}
