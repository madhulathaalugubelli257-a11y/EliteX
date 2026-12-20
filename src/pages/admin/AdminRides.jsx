// AdminRides.jsx — Manage published campus rides and student ride bookings
import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import Toast from '../../components/Toast';
import LoadingSpinner from '../../components/LoadingSpinner';
import { rideRoutes } from '../../data/rideData';
import {
  getAdminRidesApi,
  updateAdminRideApi,
  deleteAdminRideApi,
  updateAdminRideBookingStatusApi,
} from '../../services/api';

export default function AdminRides() {
  const [rides, setRides] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [tab, setTab] = useState('rides');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [routeFilter, setRouteFilter] = useState('All');
  const [toast, setToast] = useState(null);

  const loadRides = useCallback(() => {
    setLoading(true);
    setError('');
    getAdminRidesApi({
      search: search.trim() || undefined,
      route: routeFilter !== 'All' ? routeFilter : undefined,
    })
      .then((data) => {
        setRides(data.rides || []);
        setBookings(data.bookings || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load rides data.');
        setLoading(false);
      });
  }, [search, routeFilter]);

  useEffect(() => {
    const timer = setTimeout(loadRides, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [loadRides, search]);

  const handleToggleVerified = async (ride) => {
    try {
      const res = await updateAdminRideApi(ride._id, { isVerified: !ride.isVerified });
      setRides((prev) => prev.map((r) => (r._id === ride._id ? res.ride : r)));
      setToast({
        message: `Ride by ${ride.driverName} ${res.ride.isVerified ? 'verified' : 'marked unverified'}.`,
        type: 'success',
      });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update ride.', type: 'error' });
    }
  };

  const handleDeleteRide = async (ride) => {
    if (!window.confirm(`Remove ride from ${ride.from} to ${ride.to} (${ride.driverName})?`)) return;
    try {
      await deleteAdminRideApi(ride._id);
      setRides((prev) => prev.filter((r) => r._id !== ride._id));
      setToast({ message: 'Ride removed.', type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to remove ride.', type: 'error' });
    }
  };

  const handleBookingStatus = async (booking, nextStatus) => {
    try {
      const res = await updateAdminRideBookingStatusApi(booking._id, nextStatus);
      setBookings((prev) => prev.map((b) => (b._id === booking._id ? res.booking : b)));
      setToast({ message: `Booking ${booking.bookingNumber} updated to ${nextStatus}.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update booking status.', type: 'error' });
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      b.bookingNumber?.toLowerCase().includes(q) ||
      b.driverName?.toLowerCase().includes(q) ||
      b.pickupName?.toLowerCase().includes(q) ||
      b.destName?.toLowerCase().includes(q) ||
      b.studentName?.toLowerCase().includes(q) ||
      b.studentEmail?.toLowerCase().includes(q) ||
      b.studentPhone?.toLowerCase().includes(q) ||
      b.user?.name?.toLowerCase().includes(q) ||
      b.user?.email?.toLowerCase().includes(q) ||
      b.user?.phone?.toLowerCase().includes(q)
    );
  });

  return (
    <AdminLayout
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search rides by driver, pickup, destination..."
    >
      <div className="admin-page-head">
        <div>
          <h1>Ride Management</h1>
          <p>Monitor published EliteRide listings, driver verification, seats, and student bookings.</p>
        </div>
      </div>

      <div className="admin-tabs">
        <button
          type="button"
          className={`btn btn-sm ${tab === 'rides' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('rides')}
        >
          🛵 Published Rides ({rides.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${tab === 'bookings' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('bookings')}
        >
          🎫 Ride Bookings ({bookings.length})
        </button>
      </div>

      <div className="admin-panel">
        <div className="admin-toolbar">
          <input
            type="search"
            className="input-field admin-search-input"
            placeholder={tab === 'rides' ? 'Search driver, origin, destination, or vehicle...' : 'Search booking #, passenger, or route...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {tab === 'rides' && (
            <select
              className="input-field sort-select"
              value={routeFilter}
              onChange={(e) => setRouteFilter(e.target.value)}
              aria-label="Filter rides by route"
            >
              {rideRoutes.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          )}
        </div>

        {loading ? (
          <LoadingSpinner message="Loading ride data..." />
        ) : error ? (
          <div className="admin-alert admin-alert-error">❌ {error}</div>
        ) : tab === 'rides' ? (
          rides.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">🛵</span>
              <h3>No published rides found</h3>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Driver & Vehicle</th>
                    <th>Route</th>
                    <th>Schedule</th>
                    <th>Seats</th>
                    <th>Fare</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rides.map((ride) => (
                    <tr key={ride._id}>
                      <td>
                        <div><strong>{ride.driverAvatar} {ride.driverName}</strong> (★ {ride.driverRating})</div>
                        <small style={{ color: 'var(--text-muted)' }}>
                          {ride.vehicle} · {ride.vehicleNumber}
                        </small>
                      </td>
                      <td>
                        <div>{ride.from} → {ride.to}</div>
                        <small style={{ color: 'var(--text-muted)' }}>{ride.route}</small>
                      </td>
                      <td>
                        <div>{ride.date}</div>
                        <small style={{ color: 'var(--text-muted)' }}>{ride.time}</small>
                      </td>
                      <td>{ride.availableSeats} / {ride.totalSeats}</td>
                      <td><strong>₹{ride.farePerSeat}</strong></td>
                      <td>
                        <button
                          type="button"
                          className={`badge ${ride.isVerified ? 'badge-success' : 'badge-orange'}`}
                          style={{ border: 'none', cursor: 'pointer' }}
                          onClick={() => handleToggleVerified(ride)}
                        >
                          {ride.isVerified ? 'Verified' : 'Unverified'}
                        </button>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => handleDeleteRide(ride)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredBookings.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">🎫</span>
            <h3>No ride bookings found</h3>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Booking ID</th>
                  <th>Passenger</th>
                  <th>Route &amp; Schedule</th>
                  <th>Driver</th>
                  <th>Seats &amp; Fare</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredBookings.map((b) => {
                  const passengerName = b.studentName || b.user?.name || 'Student';
                  const passengerEmail = b.studentEmail || b.user?.email || '—';
                  const passengerPhone = b.studentPhone || b.user?.phone || '';
                  const travelDate = b.travelDate || b.ride?.date || b.bookedAt;
                  const travelTime = b.travelTime || b.ride?.time || '';
                  const seats = b.seatsBooked || 1;
                  const total = b.totalFare ?? b.fare;

                  return (
                    <tr key={b._id}>
                      <td><strong>{b.bookingNumber}</strong></td>
                      <td>
                        <div><strong>{passengerName}</strong></div>
                        <small style={{ color: 'var(--text-muted)', display: 'block' }}>{passengerEmail}</small>
                        {passengerPhone && (
                          <small style={{ color: 'var(--text-muted)' }}>📞 {passengerPhone}</small>
                        )}
                      </td>
                      <td>
                        <div>{b.pickupName} → {b.destName}</div>
                        <small style={{ color: 'var(--text-muted)', display: 'block' }}>
                          {travelDate} {travelTime}
                        </small>
                        <small style={{ color: 'var(--text-muted)' }}>{b.vehicleName} · {b.sharingLabel}</small>
                      </td>
                      <td>
                        <div>{b.driverName}</div>
                        {b.driverPlate && <small style={{ color: 'var(--text-muted)' }}>{b.driverPlate}</small>}
                      </td>
                      <td>
                        <div><strong>₹{total}</strong></div>
                        <small style={{ color: 'var(--text-muted)' }}>{seats} seat{seats > 1 ? 's' : ''}</small>
                      </td>
                      <td>
                        <select
                          className="sort-select"
                          value={b.status}
                          onChange={(e) => handleBookingStatus(b, e.target.value)}
                          style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                        >
                          <option value="Confirmed">Confirmed</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </AdminLayout>
  );
}
