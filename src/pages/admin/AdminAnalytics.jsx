// AdminAnalytics.jsx — Real MongoDB aggregation analytics for EliteX
import { useState, useEffect } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAdminAnalyticsApi } from '../../services/api';

export default function AdminAnalytics() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    getAdminAnalyticsApi()
      .then((data) => {
        if (active) {
          setAnalytics(data.analytics);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Failed to load analytics.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const ordersTimeline = analytics?.ordersOverTime || [];
  const maxOrderCount = Math.max(
    1,
    ...ordersTimeline.map((d) => Math.max(d.foodOrders, d.groceryOrders))
  );
  const maxRevenue = Math.max(1, ...ordersTimeline.map((d) => d.revenue));
  const statusList = analytics?.orderStatusDistribution || [];
  const totalStatusCount = Math.max(1, statusList.reduce((s, r) => s + r.count, 0));
  const ratingBreakdown = analytics?.ratings?.breakdown || [];
  const maxRatingCount = Math.max(1, ...ratingBreakdown.map((r) => r.count));
  const userRegs = analytics?.userRegistrations || [];
  const maxRegCount = Math.max(1, ...userRegs.map((u) => u.count));

  return (
    <AdminLayout>
      <div className="admin-page-head">
        <div>
          <h1>Platform Analytics</h1>
          <p>Computed live via MongoDB aggregation pipelines from real orders, users, ratings, and rides.</p>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner message="Aggregating MongoDB analytics..." />
      ) : error ? (
        <div className="admin-alert admin-alert-error">❌ {error}</div>
      ) : (
        <>
          {/* Orders & Revenue Over Time */}
          <div className="admin-charts-grid">
            <div className="admin-panel">
              <div className="admin-panel-header">
                <h3>Food & Grocery Orders Over Time</h3>
              </div>
              {ordersTimeline.length === 0 ? (
                <p>No orders recorded yet.</p>
              ) : (
                <>
                  <div className="admin-vchart">
                    {ordersTimeline.map((day) => (
                      <div key={day.date} className="admin-vchart-col">
                        <span className="admin-vchart-val">{day.foodOrders + day.groceryOrders}</span>
                        <div className="admin-vchart-bars">
                          <div
                            className="admin-vchart-bar food"
                            style={{ height: `${Math.max(8, (day.foodOrders / maxOrderCount) * 115)}px` }}
                            title={`Food: ${day.foodOrders}`}
                          />
                          <div
                            className="admin-vchart-bar grocery"
                            style={{ height: `${Math.max(8, (day.groceryOrders / maxOrderCount) * 115)}px` }}
                            title={`Grocery: ${day.groceryOrders}`}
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
                <h3>Revenue Trends (₹)</h3>
              </div>
              {ordersTimeline.length === 0 ? (
                <p>No revenue recorded yet.</p>
              ) : (
                <div className="admin-bar-list">
                  {ordersTimeline.map((day) => (
                    <div key={day.date} className="admin-bar-item">
                      <div className="admin-bar-meta">
                        <span>{day.date}</span>
                        <span>₹{day.revenue.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="admin-bar-track">
                        <div
                          className="admin-bar-fill"
                          style={{ width: `${Math.round((day.revenue / maxRevenue) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Popular Items */}
          <div className="admin-charts-grid">
            <div className="admin-panel">
              <div className="admin-panel-header">
                <h3>Most Popular Food Items</h3>
              </div>
              {!(analytics?.popularFoodItems?.length) ? (
                <p>No food orders placed yet.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Food Item</th>
                        <th>Qty Sold</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.popularFoodItems.map((item) => (
                        <tr key={item.name}>
                          <td><strong>{item.name}</strong></td>
                          <td>{item.quantitySold}</td>
                          <td>₹{item.revenue}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="admin-panel">
              <div className="admin-panel-header">
                <h3>Most Popular Grocery Products</h3>
              </div>
              {!(analytics?.popularGroceryItems?.length) ? (
                <p>No grocery orders placed yet.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Grocery Item</th>
                        <th>Qty Sold</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.popularGroceryItems.map((item) => (
                        <tr key={item.name}>
                          <td><strong>{item.name}</strong></td>
                          <td>{item.quantitySold}</td>
                          <td>₹{item.revenue}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Status, Ratings, User Registrations & Rides */}
          <div className="admin-charts-grid">
            <div className="admin-panel">
              <div className="admin-panel-header">
                <h3>Order Status Distribution</h3>
              </div>
              {statusList.length === 0 ? (
                <p>No order status records yet.</p>
              ) : (
                <div className="admin-bar-list">
                  {statusList.map((entry) => {
                    const pct = Math.round((entry.count / totalStatusCount) * 100);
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

            <div className="admin-panel">
              <div className="admin-panel-header">
                <h3>Average Customer Ratings</h3>
                <span className="badge badge-primary">
                  Avg: {analytics?.ratings?.averageRating || 0} / 5 ({analytics?.ratings?.totalRatings || 0})
                </span>
              </div>
              <div className="admin-bar-list">
                {ratingBreakdown.map((row) => (
                  <div key={row.stars} className="admin-bar-item">
                    <div className="admin-bar-meta">
                      <span>{'★'.repeat(row.stars)} ({row.stars}★)</span>
                      <span>{row.count}</span>
                    </div>
                    <div className="admin-bar-track">
                      <div
                        className="admin-bar-fill"
                        style={{ width: `${Math.round((row.count / maxRatingCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="admin-panel">
              <div className="admin-panel-header">
                <h3>User Registration Trends</h3>
              </div>
              {userRegs.length === 0 ? (
                <p>No user registration data.</p>
              ) : (
                <div className="admin-bar-list">
                  {userRegs.map((row) => (
                    <div key={row.date} className="admin-bar-item">
                      <div className="admin-bar-meta">
                        <span>{row.date}</span>
                        <span>{row.count} user{row.count !== 1 ? 's' : ''}</span>
                      </div>
                      <div className="admin-bar-track">
                        <div
                          className="admin-bar-fill"
                          style={{ width: `${Math.round((row.count / maxRegCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="admin-panel">
              <div className="admin-panel-header">
                <h3>Ride Booking Statistics</h3>
              </div>
              <div className="admin-notif-item">
                <span>Published Rides</span>
                <strong>{analytics?.rideStats?.totalPublishedRides ?? 0}</strong>
              </div>
              <div className="admin-notif-item">
                <span>Total Ride Bookings</span>
                <strong>{analytics?.rideStats?.totalBookings ?? 0}</strong>
              </div>
              <div className="admin-notif-item">
                <span>Total Ride Fare Volume</span>
                <strong>₹{(analytics?.rideStats?.totalFareVolume ?? 0).toLocaleString('en-IN')}</strong>
              </div>
              {(analytics?.rideStats?.byStatus || []).map((st) => (
                <div key={st.status} className="admin-notif-item">
                  <span>Status: {st.status}</span>
                  <strong>{st.count}</strong>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
