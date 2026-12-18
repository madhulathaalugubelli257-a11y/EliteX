// AdminRatings.jsx — Manage student order ratings & reviews with moderation audit trail
import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import Modal from '../../components/Modal';
import Toast from '../../components/Toast';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAdminRatingsApi, moderateAdminRatingApi } from '../../services/api';

export default function AdminRatings() {
  const [ratings, setRatings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [starFilter, setStarFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [moderateTarget, setModerateTarget] = useState(null);
  const [modStatus, setModStatus] = useState('visible');
  const [modNote, setModNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const loadRatings = useCallback(() => {
    setLoading(true);
    setError('');
    getAdminRatingsApi({
      search: search.trim() || undefined,
      rating: starFilter !== 'All' ? starFilter : undefined,
      ratingStatus: statusFilter !== 'ALL' ? statusFilter : undefined,
    })
      .then((data) => {
        setRatings(data.ratings || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load ratings.');
        setLoading(false);
      });
  }, [search, starFilter, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadRatings, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [loadRatings, search]);

  const openModerateModal = (entry) => {
    setModerateTarget(entry);
    setModStatus(entry.ratingStatus || 'visible');
    setModNote(entry.moderationNote || '');
  };

  const handleModerateSubmit = async (e) => {
    e.preventDefault();
    if (!moderateTarget) return;
    setSaving(true);
    try {
      await moderateAdminRatingApi(moderateTarget.orderId, modStatus, modNote);
      setModerateTarget(null);
      setToast({ message: `Review moderation status updated to "${modStatus}".`, type: 'success' });
      loadRatings();
    } catch (err) {
      setToast({ message: err.message || 'Failed to update moderation status.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search reviews, reviewer, order #, or dish..."
    >
      <div className="admin-page-head">
        <div>
          <h1>Ratings & Reviews Management</h1>
          <p>Inspect student-submitted ratings and reviews stored in MongoDB with full moderation audit tracking.</p>
        </div>
      </div>

      <div className="admin-panel">
        <div className="admin-toolbar">
          <input
            type="search"
            className="input-field admin-search-input"
            placeholder="Search review text, reviewer name/email, order #, or dish..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input-field sort-select"
            value={starFilter}
            onChange={(e) => setStarFilter(e.target.value)}
            aria-label="Filter by star rating"
          >
            <option value="All">All Star Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
          <select
            className="input-field sort-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by moderation status"
          >
            <option value="ALL">All Moderation States</option>
            <option value="visible">Visible</option>
            <option value="flagged">Flagged</option>
            <option value="hidden">Hidden</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading ratings and reviews..." />
        ) : error ? (
          <div className="admin-alert admin-alert-error">❌ {error}</div>
        ) : ratings.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">⭐</span>
            <h3>No ratings found</h3>
            <p>Submitted student order ratings will appear here once orders are rated.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Reviewer</th>
                  <th>Order #</th>
                  <th>Items</th>
                  <th>Rating</th>
                  <th>Written Review</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {ratings.map((entry) => (
                  <tr key={entry.orderId}>
                    <td>
                      <div><strong>{entry.reviewer?.name || 'Student'}</strong></div>
                      <small style={{ color: 'var(--text-muted)' }}>{entry.reviewer?.email}</small>
                    </td>
                    <td><strong>{entry.orderNumber}</strong></td>
                    <td>
                      {entry.items?.slice(0, 2).map((i) => `${i.name} × ${i.qty}`).join(', ')}
                      {entry.items?.length > 2 ? ` +${entry.items.length - 2} more` : ''}
                    </td>
                    <td>
                      <span style={{ color: '#f59e0b', fontWeight: 700 }}>
                        {'★'.repeat(entry.rating)}{'☆'.repeat(5 - entry.rating)}
                      </span>{' '}
                      <small>({entry.rating}/5)</small>
                    </td>
                    <td style={{ maxWidth: '260px' }}>
                      {entry.review ? (
                        <span>“{entry.review}”</span>
                      ) : (
                        <small style={{ color: 'var(--text-muted)' }}>No written comment</small>
                      )}
                      {entry.moderationNote && (
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Audit note: {entry.moderationNote}
                        </div>
                      )}
                    </td>
                    <td>
                      <small>{entry.ratedAt ? new Date(entry.ratedAt).toLocaleString('en-IN') : '—'}</small>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          entry.ratingStatus === 'visible'
                            ? 'badge-success'
                            : entry.ratingStatus === 'flagged'
                            ? 'badge-orange'
                            : 'badge-danger'
                        }`}
                      >
                        {entry.ratingStatus}
                      </span>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => setSelectedEntry(entry)}
                        >
                          Order
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => openModerateModal(entry)}
                        >
                          Moderate
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Associated Order Modal */}
      <Modal
        isOpen={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title={`📦 Associated Order: ${selectedEntry?.orderNumber || ''}`}
      >
        {selectedEntry && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="rate-order-meta">
              <strong>Reviewer: {selectedEntry.reviewer?.name} ({selectedEntry.reviewer?.email})</strong>
              <span>Order Type: {selectedEntry.orderType} · Status: {selectedEntry.orderStatus}</span>
              <span>Order Date: {selectedEntry.orderDate}</span>
              <span>Order Total: ₹{selectedEntry.orderTotal}</span>
            </div>

            <h4>Items in Order</h4>
            {selectedEntry.items?.map((item, idx) => (
              <div key={`${item.itemId}-${idx}`} className="admin-notif-item">
                <span>
                  {item.name} × {item.qty}
                  {item.restaurantName ? ` (${item.restaurantName})` : ''}
                </span>
                <strong>₹{item.price * item.qty}</strong>
              </div>
            ))}

            <div className="rate-order-meta">
              <strong>Rating: {'★'.repeat(selectedEntry.rating)} ({selectedEntry.rating}/5)</strong>
              <span>Review: {selectedEntry.review || 'No written comment'}</span>
              {selectedEntry.moderatedAt && (
                <span>
                  Moderated ({selectedEntry.ratingStatus}) on{' '}
                  {new Date(selectedEntry.moderatedAt).toLocaleString('en-IN')}
                  {selectedEntry.moderatedBy?.name ? ` by ${selectedEntry.moderatedBy.name}` : ''}
                </span>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Moderation Audit Modal */}
      <Modal
        isOpen={Boolean(moderateTarget)}
        onClose={() => !saving && setModerateTarget(null)}
        title="🛡️ Moderate Rating & Review"
      >
        {moderateTarget && (
          <form onSubmit={handleModerateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="rate-order-meta">
              <strong>{moderateTarget.orderNumber} — {moderateTarget.reviewer?.name}</strong>
              <span>Rating: {moderateTarget.rating}/5 · “{moderateTarget.review || 'No written review'}”</span>
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label>Moderation Status</label>
              <select
                className="input-field sort-select"
                value={modStatus}
                onChange={(e) => setModStatus(e.target.value)}
              >
                <option value="visible">visible — Approved & displayed</option>
                <option value="flagged">flagged — Marked for review</option>
                <option value="hidden">hidden — Hidden from public view (record preserved)</option>
              </select>
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label>Moderation Audit Note</label>
              <textarea
                rows={3}
                maxLength={300}
                className="input-field"
                value={modNote}
                onChange={(e) => setModNote(e.target.value)}
                placeholder="Reason for flagging or hiding this review..."
              />
            </div>

            <div className="rate-modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setModerateTarget(null)} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Moderation'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </AdminLayout>
  );
}
