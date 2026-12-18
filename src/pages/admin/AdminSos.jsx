// AdminSos.jsx — View, search, filter, and manage campus SOS emergency requests
import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import Modal from '../../components/Modal';
import Toast from '../../components/Toast';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAdminSosApi, updateAdminSosStatusApi } from '../../services/api';

const SOS_STATUSES = ['Active', 'Dispatched', 'Resolved', 'Cancelled'];

export default function AdminSos() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedSos, setSelectedSos] = useState(null);
  const [adminNote, setAdminNote] = useState('');
  const [nextStatus, setNextStatus] = useState('Active');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const loadSosRequests = useCallback(() => {
    setLoading(true);
    setError('');
    getAdminSosApi({
      search: search.trim() || undefined,
      status: statusFilter !== 'ALL' ? statusFilter : undefined,
    })
      .then((data) => {
        setRequests(data.requests || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load SOS requests.');
        setLoading(false);
      });
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadSosRequests, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [loadSosRequests, search]);

  const handleQuickStatus = async (sos, status) => {
    try {
      const res = await updateAdminSosStatusApi(sos._id, status, sos.adminNote || '');
      setRequests((prev) => prev.map((r) => (r._id === sos._id ? res.sos : r)));
      if (selectedSos?._id === sos._id) {
        setSelectedSos(res.sos);
        setNextStatus(res.sos.status);
      }
      setToast({ message: `SOS ${sos.requestNumber} marked as ${status}.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update SOS status.', type: 'error' });
    }
  };

  const openDetails = (sos) => {
    setSelectedSos(sos);
    setNextStatus(sos.status);
    setAdminNote(sos.adminNote || '');
  };

  const handleModalSave = async (e) => {
    e.preventDefault();
    if (!selectedSos) return;
    setSaving(true);
    try {
      const res = await updateAdminSosStatusApi(selectedSos._id, nextStatus, adminNote);
      setRequests((prev) => prev.map((r) => (r._id === selectedSos._id ? res.sos : r)));
      setSelectedSos(null);
      setToast({ message: `SOS ${selectedSos.requestNumber} updated.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to save SOS update.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search by SOS ID, student name, location, or hospital..."
    >
      <div className="admin-page-head">
        <div>
          <h1>SOS Management</h1>
          <p>Monitor and update student emergency SOS logs persisted in MongoDB.</p>
        </div>
      </div>

      <div className="admin-panel">
        <div className="admin-toolbar">
          <input
            type="search"
            className="input-field admin-search-input"
            placeholder="Search by SOS ID, student, location, type, or hospital..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input-field sort-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter SOS by status"
          >
            <option value="ALL">All Statuses</option>
            {SOS_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading SOS requests..." />
        ) : error ? (
          <div className="admin-alert admin-alert-error">❌ {error}</div>
        ) : requests.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">🚨</span>
            <h3>No SOS requests found</h3>
            <p>All campus SOS logs submitted by students appear here.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>SOS ID</th>
                  <th>Student</th>
                  <th>Emergency</th>
                  <th>Location</th>
                  <th>Hospital</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Manage</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((sos) => (
                  <tr key={sos._id}>
                    <td><strong>{sos.requestNumber}</strong></td>
                    <td>
                      <div><strong>{sos.customerName || sos.user?.name || 'Student'}</strong></div>
                      <small style={{ color: 'var(--text-muted)', display: 'block' }}>
                        {sos.customerEmail || sos.user?.email}
                      </small>
                      {(sos.customerPhone || sos.user?.phone) && (
                        <small style={{ color: 'var(--text-muted)' }}>
                          📞 {sos.customerPhone || sos.user?.phone}
                        </small>
                      )}
                    </td>
                    <td>{sos.emergencyType}</td>
                    <td>{sos.location}</td>
                    <td>
                      <div>{sos.hospitalName}</div>
                      {sos.eta && <small style={{ color: 'var(--text-muted)' }}>ETA ~{sos.eta} min</small>}
                    </td>
                    <td><small>{sos.date}</small></td>
                    <td>
                      <select
                        className="sort-select"
                        value={sos.status}
                        onChange={(e) => handleQuickStatus(sos, e.target.value)}
                        aria-label={`Update status for ${sos.requestNumber}`}
                        style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                      >
                        {SOS_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() => openDetails(sos)}
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(selectedSos)}
        onClose={() => setSelectedSos(null)}
        title={`🚨 ${selectedSos?.requestNumber || 'SOS Details'}`}
      >
        {selectedSos && (
          <form onSubmit={handleModalSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="rate-order-meta">
              <strong>Student: {selectedSos.customerName || selectedSos.user?.name || 'Student'}</strong>
              <span>Email: {selectedSos.customerEmail || selectedSos.user?.email || '—'}</span>
              <span>Phone: {selectedSos.customerPhone || selectedSos.user?.phone || '—'}</span>
              <span>Emergency Type: {selectedSos.emergencyType}</span>
              <span>Location: {selectedSos.location}</span>
              <span>Hospital: {selectedSos.hospitalName} ({selectedSos.hospitalContact || 'Campus Desk'})</span>
              <span>Submitted: {selectedSos.date}</span>
            </div>

            <div className="input-group">
              <label htmlFor="sos-status-select">Request Status</label>
              <select
                id="sos-status-select"
                className="input-field sort-select"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
              >
                {SOS_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="input-group">
              <label htmlFor="sos-admin-note">Response Note</label>
              <textarea
                id="sos-admin-note"
                className="input-field"
                rows={3}
                maxLength={300}
                placeholder="Add campus response / follow-up note..."
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
              />
            </div>

            <div className="rate-modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedSos(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Update'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </AdminLayout>
  );
}
