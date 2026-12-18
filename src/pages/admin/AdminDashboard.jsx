// AdminDashboard.jsx — Overview with 11 real MongoDB KPIs, charts, and recent activity
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAdminDashboardApi, getAdminAnalyticsApi } from '../../services/api';

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([getAdminDashboardApi(), getAdminAnalyticsApi()])
      .then(([dashData, analyticsData]) => {
        if (active) {
          setDashboard(dashData);
          setAnalytics(analyticsData.analytics);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Failed to load dashboard metrics.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const summary = dashboard?.summary || {};
  const cards = [
    { label: 'Total Registered Users', value: summary.totalUsers ?? 0, icon: '👥' },
    { label: 'Total Students', value: summary.totalStudents ?? 0, icon: '🎓' },
    { label: 'Total Vendors', value: summary.totalVendors ?? 0, icon: '🏪' },
    { label: 'Total Food Orders', value: summary.totalFoodOrders ?? 0, icon: '🍱' },
    { label: 'Total Grocery Orders', value: summary.totalGroceryOrders ?? 0, icon: '🛒' },
    { label: 'Total Revenue', value: `₹${(summary.totalRevenue ?? 0).toLocaleString('en-IN')}`, icon: '💰' },
    { label: 'Total Food Products', value: summary.totalFoodProducts ?? 0, icon: '🍛' },
    { label: 'Total Grocery Products', value: summary.totalGroceryProducts ?? 0, icon: '🥦' },
    { label: 'Published Rides', value: summary.totalPublishedRides ?? 0, icon: '🛵' },
    { label: 'Total Ride Bookings', value: summary.totalRideBookings ?? 0, icon: '🎫' },
    { label: 'SOS Requests', value: summary.totalSosRequests ?? 0, icon: '🚨' },
    {
      label: 'Average Order Rating',
      value: summary.totalRatings > 0 ? `${summary.averageOrderRating} / 5 (${summary.totalRatings})` : 'No ratings yet',
      icon: '⭐',
    },
  ];

  const recentOrders = (dashboard?.recentOrders || []).filter((order) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      order.orderNumber?.toLowerCase().includes(q) ||
      order.user?.name?.toLowerCase().includes(q) ||
      order.status?.toLowerCase().includes(q)
    );
  });

  const statusList = dashboard?.orderStatusDistribution || [];
  const totalOrdersForBar = Math.max(1, statusList.reduce((sum, s) => sum + s.count, 0));
  const timeline = (analytics?.ordersOverTime || []).slice(-7);
  const maxDailyOrders = Math.max(
    1,
    ...timeline.map((d) => Math.max(d.foodOrders, d.groceryOrders))
  );

  return (
    <AdminLayout
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Filter recent orders by ID, user, or status..."
    >
      <div className="admin-page-head">
        <div>
          <h1>Admin Dashboard</h1>
          <p>Live platform metrics powered directly by MongoDB Atlas.</p>
        </div>
        <div className="admin-row-actions">
          <Link to="/admin/orders" className="btn btn-secondary btn-sm">Manage Orders</Link>
          <Link to="/admin/analytics" className="btn btn-primary btn-sm">Full Analytics →</Link>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner message="Loading live MongoDB dashboard..." />
      ) : error ? (
        <div className="admin-alert admin-alert-error">❌ {error}</div>
      ) : (
        <>
          {/* 11 Summary KPI Cards */}
          <section className="admin-kpi-grid" aria-label="Dashboard summary cards">
            {cards.map((c) => (
              <div key={c.label} className="admin-kpi-card">
                <div className="admin-kpi-icon">{c.icon}</div>
                <div>
                  <div className="admin-kpi-value">{c.value}</div>
                  <div className="admin-kpi-label">{c.label}</div>
                </div>
              </div>
            ))}
          </section>

          {/* Charts Row */}
          <section className="admin-charts-grid">
            <div className="admin-panel">
              <div className="admin-panel-header">
                <h3>Orders Over Time</h3>
                <span className="badge badge-primary">Last {timeline.length} active days</span>
              </div>
              {timeline.length === 0 ? (
                <p>No order history recorded yet.</p>
              ) : (
                <>
                  <div className="admin-vchart">
                    {timeline.map((day) => (
                      <div key={day.date} className="admin-vchart-col">
                        <span className="admin-vchart-val">₹{day.revenue}</span>
                        <div className="admin-vchart-bars">
                          <div
                            className="admin-vchart-bar food"
                            style={{ height: `${Math.max(8, (day.foodOrders / maxDailyOrders) * 115)}px` }}
                            title={`Food orders: ${day.foodOrders}`}
                          />
                          <div
                            className="admin-vchart-bar grocery"
                            style={{ height: `${Math.max(8, (day.groceryOrders / maxDailyOrders) * 115)}px` }}
                            title={`Grocery orders: ${day.groceryOrders}`}
                          />
                        </div>
                        <span className="admin-vchart-label">{day.date.slice(5)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="admin-legend">
                    <span><i className="admin-dot" style={{ background: 'var(--primary)' }} /> Food Orders</span>
                    <span><i className="admin-dot" style={{ background: 'var(--accent)' }} /> Grocery Orders</span>
                  </div>
                </>
              )}
            </div>

            <div className="admin-panel">
              <div className="admin-panel-header">
                <h3>Order Status Distribution</h3>
              </div>
              {statusList.length === 0 ? (
                <p>No orders placed yet.</p>
              ) : (
                <div className="admin-bar-list">
                  {statusList.map((entry) => {
                    const pct = Math.round((entry.count / totalOrdersForBar) * 100);
                    return (
                      <div key={entry.status} className="admin-bar-item">
                        <div className="admin-bar-meta">
                          <span>{entry.status}</span>
                          <span>{entry.count} ({pct}%)</span>
                        </div>
                        <div className="admin-bar-track">
                          <div className="admin-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Recent Orders Table */}
          <section className="admin-panel">
            <div className="admin-panel-header">
              <h3>Recent Orders</h3>
              <Link to="/admin/orders" className="btn btn-sm btn-secondary">View All Orders →</Link>
            </div>
            {recentOrders.length === 0 ? (
              <p>No matching orders found.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Customer</th>
                      <th>Type</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentOrders.map((order) => (
                      <tr key={order._id}>
                        <td><strong>{order.orderNumber}</strong></td>
                        <td>
                          <div>{order.user?.name || 'Student'}</div>
                          <small style={{ color: 'var(--text-muted)' }}>{order.user?.email}</small>
                        </td>
                        <td>
                          <span className={`badge ${order.type === 'food' ? 'badge-danger' : 'badge-success'}`}>
                            {order.type}
                          </span>
                        </td>
                        <td><strong>₹{order.total}</strong></td>
                        <td><span className="badge badge-primary">{order.status}</span></td>
                        <td>{order.rating ? `⭐ ${order.rating}/5` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </AdminLayout>
  );
}
