// VendorProfile.jsx — Vendor profile details & password management
import { useState } from 'react';
import VendorLayout from '../../components/vendor/VendorLayout';
import Toast from '../../components/Toast';
import { useAuth } from '../../context/AuthContext';
import { changePasswordApi } from '../../services/api';

export default function VendorProfile() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    college: user?.college || '',
  });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile(form);
      setToast({ message: 'Vendor profile updated.', type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update profile.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await changePasswordApi(pwForm.currentPassword, pwForm.newPassword);
      setPwForm({ currentPassword: '', newPassword: '' });
      setToast({ message: 'Password updated successfully.', type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update password.', type: 'error' });
    }
  };

  return (
    <VendorLayout>
      <div className="admin-page-head">
        <div>
          <h1>Vendor Profile</h1>
          <p>Account role: <span className="badge badge-success">{user?.role}</span> · {user?.email}</p>
        </div>
      </div>

      <div className="admin-two-col">
        <div className="admin-panel">
          <h2>Business / Contact Info</h2>
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
            <div className="input-group">
              <label>Business / Vendor Name</label>
              <input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="input-group">
              <label>Phone</label>
              <input className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="input-group">
              <label>Campus / Location</label>
              <input className="input-field" value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        <div className="admin-panel">
          <h2>Change Password</h2>
          <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
            <div className="input-group">
              <label>Current Password</label>
              <input type="password" className="input-field" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} required />
            </div>
            <div className="input-group">
              <label>New Password</label>
              <input type="password" minLength={6} className="input-field" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} required />
            </div>
            <button type="submit" className="btn btn-secondary">Update Password</button>
          </form>
        </div>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </VendorLayout>
  );
}
