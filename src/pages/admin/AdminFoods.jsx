// AdminFoods.jsx — Full FoodItem CRUD, search, category & veg filtering, pricing & availability
import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import Modal from '../../components/Modal';
import Toast from '../../components/Toast';
import LoadingSpinner from '../../components/LoadingSpinner';
import { foodCategories } from '../../data/foodData';
import {
  getAdminFoodsApi,
  createFoodApi,
  updateFoodApi,
  deleteFoodApi,
} from '../../services/api';

const emptyFoodForm = {
  name: '',
  category: 'Snacks',
  subCategory: '',
  type: 'veg',
  price: '',
  restaurant: '',
  deliveryTime: '25 mins',
  image: '',
  description: '',
  isAvailable: true,
  isPopular: false,
};

export default function AdminFoods() {
  const [foods, setFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyFoodForm);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const loadFoods = useCallback(() => {
    setLoading(true);
    setError('');
    getAdminFoodsApi({
      search: search.trim() || undefined,
      category: category !== 'All' ? category : undefined,
      type: typeFilter !== 'ALL' ? typeFilter : undefined,
      limit: 300,
    })
      .then((data) => {
        setFoods(data.items || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to fetch food items.');
        setLoading(false);
      });
  }, [search, category, typeFilter]);

  useEffect(() => {
    const timer = setTimeout(loadFoods, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [loadFoods, search]);

  const openAddModal = () => {
    setEditingId(null);
    setForm(emptyFoodForm);
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingId(item._id);
    setForm({
      name: item.name || '',
      category: item.category || 'Snacks',
      subCategory: item.subCategory || '',
      type: item.type || 'veg',
      price: String(item.price ?? ''),
      restaurant: item.restaurant || '',
      deliveryTime: item.deliveryTime || '25 mins',
      image: item.image || '',
      description: item.description || '',
      isAvailable: item.isAvailable !== false,
      isPopular: Boolean(item.isPopular),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.restaurant.trim() || form.price === '') {
      setToast({ message: 'Name, restaurant, and price are required.', type: 'error' });
      return;
    }

    setSaving(true);
    const payload = {
      ...form,
      price: Number(form.price),
    };

    try {
      if (editingId) {
        const res = await updateFoodApi(editingId, payload);
        setFoods((prev) => prev.map((f) => (f._id === editingId ? res.item : f)));
        setToast({ message: 'Food item updated in MongoDB.', type: 'success' });
      } else {
        const res = await createFoodApi(payload);
        setFoods((prev) => [res.item, ...prev]);
        setToast({ message: 'Food item created in MongoDB.', type: 'success' });
      }
      setModalOpen(false);
    } catch (err) {
      setToast({ message: err.message || 'Failed to save food item.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (item) => {
    const nextAvailable = item.isAvailable === false;
    try {
      const res = await updateFoodApi(item._id, { isAvailable: nextAvailable });
      setFoods((prev) => prev.map((f) => (f._id === item._id ? res.item : f)));
      setToast({
        message: `${item.name} marked ${nextAvailable ? 'available' : 'unavailable'}.`,
        type: 'success',
      });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update availability.', type: 'error' });
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}" permanently from MongoDB?`)) return;
    try {
      await deleteFoodApi(item._id);
      setFoods((prev) => prev.filter((f) => f._id !== item._id));
      setToast({ message: `${item.name} deleted.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to delete food item.', type: 'error' });
    }
  };

  return (
    <AdminLayout
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search food items or restaurants..."
    >
      <div className="admin-page-head">
        <div>
          <h1>Food Management</h1>
          <p>Create, edit, price, toggle availability, or delete EliteEats dishes ({foods.length} shown).</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAddModal}>
          + Add Food Item
        </button>
      </div>

      <div className="admin-panel">
        <div className="admin-toolbar">
          <input
            type="search"
            className="input-field admin-search-input"
            placeholder="Search dish, category, or restaurant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input-field sort-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter food by category"
          >
            {foodCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            className="input-field sort-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter food by veg/non-veg"
          >
            <option value="ALL">Veg & Non-Veg</option>
            <option value="veg">Veg Only</option>
            <option value="nonveg">Non-Veg Only</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading food catalog..." />
        ) : error ? (
          <div className="admin-alert admin-alert-error">❌ {error}</div>
        ) : foods.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">🍱</span>
            <h3>No food items match</h3>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Dish</th>
                  <th>Restaurant</th>
                  <th>Category</th>
                  <th>Type</th>
                  <th>Price</th>
                  <th>Rating</th>
                  <th>Availability</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {foods.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {item.image && <img src={item.image} alt={item.name} className="admin-thumb" />}
                        <div>
                          <strong>{item.name}</strong>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                            {item.deliveryTime}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>{item.restaurant}</td>
                    <td>{item.category}</td>
                    <td>
                      <span className={`badge ${item.type === 'veg' ? 'badge-success' : 'badge-danger'}`}>
                        {item.type}
                      </span>
                    </td>
                    <td><strong>₹{item.price}</strong></td>
                    <td>⭐ {item.rating ?? 4.5}</td>
                    <td>
                      <button
                        type="button"
                        className={`badge ${item.isAvailable !== false ? 'badge-success' : 'badge-danger'}`}
                        style={{ border: 'none', cursor: 'pointer' }}
                        onClick={() => handleToggleAvailability(item)}
                      >
                        {item.isAvailable !== false ? 'Available' : 'Unavailable'}
                      </button>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => openEditModal(item)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => handleDelete(item)}
                        >
                          Delete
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

      {/* Add / Edit Food Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingId ? '✏️ Edit Food Item' : '➕ Add Food Item'}
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="admin-form-grid">
            <div className="input-group">
              <label>Food Name *</label>
              <input
                type="text"
                className="input-field"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="input-group">
              <label>Restaurant *</label>
              <input
                type="text"
                className="input-field"
                value={form.restaurant}
                onChange={(e) => setForm((p) => ({ ...p, restaurant: e.target.value }))}
                required
              />
            </div>
            <div className="input-group">
              <label>Category *</label>
              <select
                className="input-field sort-select"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                {foodCategories.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label>Type</label>
              <select
                className="input-field sort-select"
                value={form.type}
                onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
              >
                <option value="veg">Veg</option>
                <option value="nonveg">Non-Veg</option>
              </select>
            </div>
            <div className="input-group">
              <label>Price (₹) *</label>
              <input
                type="number"
                min="0"
                className="input-field"
                value={form.price}
                onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                required
              />
            </div>
            <div className="input-group">
              <label>Delivery Time</label>
              <input
                type="text"
                className="input-field"
                value={form.deliveryTime}
                onChange={(e) => setForm((p) => ({ ...p, deliveryTime: e.target.value }))}
              />
            </div>
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>Image URL</label>
            <input
              type="url"
              className="input-field"
              value={form.image}
              onChange={(e) => setForm((p) => ({ ...p, image: e.target.value }))}
              placeholder="https://..."
            />
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label>Description</label>
            <textarea
              rows={2}
              className="input-field"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }}>
            <label className="admin-checkbox-label">
              <input
                type="checkbox"
                checked={form.isAvailable}
                onChange={(e) => setForm((p) => ({ ...p, isAvailable: e.target.checked }))}
              />
              <span>Available for ordering</span>
            </label>
            <label className="admin-checkbox-label">
              <input
                type="checkbox"
                checked={form.isPopular}
                onChange={(e) => setForm((p) => ({ ...p, isPopular: e.target.checked }))}
              />
              <span>Popular item</span>
            </label>
          </div>

          <div className="rate-modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Food Item'}
            </button>
          </div>
        </form>
      </Modal>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </AdminLayout>
  );
}
