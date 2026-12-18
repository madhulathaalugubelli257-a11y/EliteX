// AdminUsers.jsx — Manage registered users, search, filter by role, view order history, activate/deactivate
import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import Modal from '../../components/Modal';
import Toast from '../../components/Toast';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import {
  getAdminUsersApi,
  getAdminUserDetailsApi,
  updateAdminUserStatusApi,
  deleteAdminUserApi,
} from '../../services/api';

export default function AdminUsers() {
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [selectedUserDetail, setSelectedUserDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const loadUsers = useCallback(() => {
    setLoading(true);
    setError('');
    getAdminUsersApi({
      search: search.trim() || undefined,
      role: roleFilter !== 'ALL' ? roleFilter : undefined,
      limit: 100,
    })
      .then((data) => {
        setUsers(data.users || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load users.');
        setLoading(false);
      });
  }, [search, roleFilter]);

  useEffect(() => {
    const timer = setTimeout(loadUsers, search ? 220 : 0);
    return () => clearTimeout(timer);
  }, [loadUsers, search]);

  const handleViewDetails = async (userId) => {
    setDetailLoading(true);
    setSelectedUserDetail({ loading: true });
    try {
      const data = await getAdminUserDetailsApi(userId);
      setSelectedUserDetail(data);
    } catch (err) {
      setSelectedUserDetail(null);
      setToast({ message: err.message || 'Could not load user details.', type: 'error' });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleActive = async (targetUser) => {
    if (targetUser.id === currentAdmin?.id) {
      setToast({ message: 'You cannot deactivate your own admin account.', type: 'error' });
      return;
    }

    try {
      const nextActive = !targetUser.isActive;
      const data = await updateAdminUserStatusApi(targetUser.id, { isActive: nextActive });
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, isActive: data.user.isActive } : u))
      );
      setToast({
        message: `${targetUser.name} ${nextActive ? 'activated' : 'deactivated'}.`,
        type: 'success',
      });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update account status.', type: 'error' });
    }
  };

  const handleRoleChange = async (targetUser, newRole) => {
    if (targetUser.id === currentAdmin?.id) {
      setToast({ message: 'You cannot change your own role.', type: 'error' });
      return;
    }
    try {
      const data = await updateAdminUserStatusApi(targetUser.id, { role: newRole });
      setUsers((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, role: data.user.role } : u))
      );
      setToast({ message: `${targetUser.name} role updated to ${newRole}.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update role.', type: 'error' });
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (targetUser.id === currentAdmin?.id || targetUser.role === 'ADMIN') {
      setToast({ message: 'Administrator accounts cannot be deleted.', type: 'error' });
      return;
    }
    try {
      await deleteAdminUserApi(targetUser.id);
      setUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
      if (selectedUserDetail?.user?.id === targetUser.id) {
        setSelectedUserDetail(null);
      }
      setToast({ message: `${targetUser.name} deleted.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to delete user.', type: 'error' });
    }
  };

  return (
    <AdminLayout
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search users by name or email..."
    >
      <div className="admin-page-head">
        <div>
          <h1>User Management</h1>
          <p>View registered students, vendors, and admins, inspect order history, and manage account status.</p>
        </div>
      </div>

      <div className="admin-panel">
        <div className="admin-toolbar">
          <input
            type="search"
            className="input-field admin-search-input"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input-field sort-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter users by role"
          >
            <option value="ALL">All Roles</option>
            <option value="STUDENT">STUDENT</option>
            <option value="VENDOR">VENDOR</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading users..." />
        ) : error ? (
          <div className="admin-alert admin-alert-error">❌ {error}</div>
        ) : users.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">👥</span>
            <h3>No users found</h3>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>College</th>
                  <th>Joined</th>
                  <th>Orders</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u.id === currentAdmin?.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div><strong>{u.avatar || '👤'} {u.name}</strong></div>
                        <small style={{ color: 'var(--text-muted)' }}>{u.email}</small>
                      </td>
                      <td>
                        <select
                          className="sort-select"
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) => handleRoleChange(u, e.target.value)}
                          aria-label={`Change role for ${u.name}`}
                          style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                        >
                          <option value="STUDENT">STUDENT</option>
                          <option value="VENDOR">VENDOR</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td>{u.college || '—'}</td>
                      <td>{u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                      <td>{u.orderCount ?? 0}</td>
                      <td>
                        <span className={`badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() => handleViewDetails(u.id)}
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm ${u.isActive ? 'btn-danger' : 'btn-primary'}`}
                            disabled={isSelf}
                            onClick={() => handleToggleActive(u)}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          {u.role !== 'ADMIN' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary"
                              onClick={() => handleDeleteUser(u)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* User Details Modal */}
      <Modal
        isOpen={Boolean(selectedUserDetail)}
        onClose={() => setSelectedUserDetail(null)}
        title="👤 User Details & Order History"
      >
        {detailLoading || selectedUserDetail?.loading ? (
          <LoadingSpinner message="Loading user history..." />
        ) : selectedUserDetail?.user ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="rate-order-meta">
              <strong>{selectedUserDetail.user.name} ({selectedUserDetail.user.role})</strong>
              <span>Email: {selectedUserDetail.user.email}</span>
              <span>Phone: {selectedUserDetail.user.phone || 'Not provided'}</span>
              <span>College: {selectedUserDetail.user.college || 'Not provided'}</span>
              <span>
                Registered: {new Date(selectedUserDetail.user.createdAt).toLocaleString('en-IN')}
              </span>
              <span>
                Status: {selectedUserDetail.user.isActive ? 'Active' : 'Deactivated'}
              </span>
            </div>

            <h4>Order History ({selectedUserDetail.orders?.length || 0})</h4>
            {!selectedUserDetail.orders?.length ? (
              <p style={{ fontSize: '0.88rem' }}>No orders placed by this user yet.</p>
            ) : (
              <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {selectedUserDetail.orders.map((ord) => (
                  <div key={ord._id} className="admin-notif-item">
                    <div>
                      <strong>{ord.orderNumber}</strong> ({ord.type})
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{ord.date}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong>₹{ord.total}</strong>
                      <div style={{ fontSize: '0.76rem' }}>{ord.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </AdminLayout>
  );
}
