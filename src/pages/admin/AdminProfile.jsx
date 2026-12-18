// AdminProfile.jsx — View/update admin profile & securely change password
import { useState, useEffect } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import Toast from '../../components/Toast';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { getAdminProfileApi, updateAdminProfileApi } from '../../services/api';

export default function AdminProfile() {
  const { syncUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatar, setAvatar] = useState('🛡️');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let active = true;
    getAdminProfileApi()
      .then((data) => {
        if (active && data?.user) {
          setProfile(data.user);
          setName(data.user.name || '');
          setPhone(data.user.phone || '');
          setAvatar(data.user.avatar || '🛡️');
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setToast({ message: err.message || 'Failed to load profile.', type: 'error' });
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setToast({ message: 'Name is required.', type: 'error' });
      return;
    }

    if (newPassword || currentPassword || confirmPassword) {
      if (!currentPassword) {
        setToast({ message: 'Enter your current password to change password.', type: 'error' });
        return;
      }
      if (newPassword.length < 6) {
        setToast({ message: 'New password must be at least 6 characters.', type: 'error' });
        return;
      }
      if (newPassword !== confirmPassword) {
        setToast({ message: 'New passwords do not match.', type: 'error' });
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        avatar,
      };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const data = await updateAdminProfileApi(payload);
      setProfile(data.user);
      syncUser(data.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setToast({ message: data.message || 'Admin profile updated.', type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update profile.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout>
      <div className="admin-page-head">
        <div>
          <h1>Admin Profile</h1>
          <p>Manage your administrator account details and security credentials.</p>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner message="Loading admin profile..." />
      ) : (
        <div className="admin-charts-grid">
          <div className="admin-panel">
            <div className="admin-panel-header">
              <h3>Account Summary</h3>
              <span className="badge badge-primary">{profile?.role || 'ADMIN'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '18px' }}>
              <div style={{ fontSize: '3rem' }}>{avatar}</div>
              <div>
                <h2 style={{ fontSize: '1.35rem' }}>{profile?.name}</h2>
                <p style={{ fontSize: '0.9rem' }}>{profile?.email}</p>
              </div>
            </div>
            <div className="admin-notif-item">
              <span>Role</span>
              <strong>{profile?.role}</strong>
            </div>
            <div className="admin-notif-item">
              <span>Account Status</span>
              <strong>{profile?.isActive ? 'Active' : 'Inactive'}</strong>
            </div>
            <div className="admin-notif-item">
              <span>Joined</span>
              <strong>{profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString('en-IN') : '—'}</strong>
            </div>
          </div>

          <div className="admin-panel">
            <div className="admin-panel-header">
              <h3>Update Profile & Password</h3>
            </div>
            <form onSubmit={handleSaveProfile}>
              <div className="input-group">
                <label>Admin Name</label>
                <input
                  type="text"
                  className="input-field"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="input-group">
                <label>Email Address (Read-only)</label>
                <input
                  type="email"
                  className="input-field"
                  value={profile?.email || ''}
                  disabled
                />
              </div>
              <div className="input-group">
                <label>Phone Number</label>
                <input
                  type="tel"
                  className="input-field"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 90000 22222"
                />
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--card-border)', margin: '18px 0' }} />
              <h4 style={{ marginBottom: '12px' }}>Change Password (Optional)</h4>

              <div className="input-group">
                <label>Current Password</label>
                <input
                  type="password"
                  className="input-field"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                />
              </div>
              <div className="admin-form-grid">
                <div className="input-group">
                  <label>New Password</label>
                  <input
                    type="password"
                    className="input-field"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                  />
                </div>
                <div className="input-group">
                  <label>Confirm New Password</label>
                  <input
                    type="password"
                    className="input-field"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : '💾 Save Profile Changes'}
              </button>
            </form>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </AdminLayout>
  );
}
