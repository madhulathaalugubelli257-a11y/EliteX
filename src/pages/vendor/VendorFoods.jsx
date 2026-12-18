// VendorFoods.jsx — Vendor-owned FoodItem CRUD (strictly scoped by backend ownership checks)
import { useState, useEffect, useCallback } from 'react';
import VendorLayout from '../../components/vendor/VendorLayout';
import Modal from '../../components/Modal';
import Toast from '../../components/Toast';
import LoadingSpinner from '../../components/LoadingSpinner';
import { foodCategories } from '../../data/foodData';
import {
  getVendorFoodsApi,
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
};

export default function VendorFoods() {
  const [foods, setFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyFoodForm);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const loadFoods = useCallback(() => {
    setLoading(true);
    setError('');
    getVendorFoodsApi({
      search: search.trim() || undefined,
      category: category !== 'All' ? category : undefined,
    })
      .then((data) => {
        setFoods(data.items || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load your food products.');
        setLoading(false);
      });
  }, [search, category]);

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
    try {
      const payload = { ...form, price: Number(form.price) };
      if (editingId) {
        const res = await updateFoodApi(editingId, payload);
        setFoods((prev) => prev.map((f) => (f._id === editingId ? res.item : f)));
        setToast({ message: 'Food product updated.', type: 'success' });
      } else {
        const res = await createFoodApi(payload);
        setFoods((prev) => [res.item, ...prev]);
        setToast({ message: 'Food product added.', type: 'success' });
      }
      setModalOpen(false);
    } catch (err) {
      setToast({ message: err.message || 'Failed to save food product.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (item) => {
    try {
      const res = await updateFoodApi(item._id, { isAvailable: item.isAvailable === false });
      setFoods((prev) => prev.map((f) => (f._id === item._id ? res.item : f)));
      setToast({ message: `${item.name} marked ${res.item.isAvailable ? 'available' : 'unavailable'}.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update availability.', type: 'error' });
    }
  };

  const handleDelete = async (item) => {
    try {
      await deleteFoodApi(item._id);
      setFoods((prev) => prev.filter((f) => f._id !== item._id));
      setToast({ message: `${item.name} deleted.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to delete food item.', type: 'error' });
    }
  };

  return (
    <VendorLayout
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search your food products..."
    >
      <div className="admin-page-head">
        <div>
          <h1>My Food Products</h1>
          <p>Add, edit, delete, and toggle availability for food items you own.</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openAddModal}>
          + Add Food Item
        </button>
      </div>

      <div className="admin-panel">
        <div className="admin-toolbar">
          <input
            type="search"
            className="input-field admin-search-input"
            placeholder="Search by item name or restaurant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input-field sort-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {foodCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading your food listings..." />
        ) : error ? (
          <div className="admin-alert admin-alert-error">❌ {error}</div>
        ) : foods.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">🍱</span>
            <h3>No food items owned yet</h3>
            <p>Click “+ Add Food Item” to publish your first dish on EliteEats.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Dish</th>
                  <th>Category</th>
                  <th>Restaurant</th>
                  <th>Price</th>
                  <th>Availability</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {foods.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <strong>{item.name}</strong>
                      <div><small style={{ color: 'var(--text-muted)' }}>{item.type}</small></div>
                    </td>
                    <td>{item.category}</td>
                    <td>{item.restaurant}</td>
                    <td><strong>₹{item.price}</strong></td>
                    <td>
                      <button
                        type="button"
                        className={`badge ${item.isAvailable !== false ? 'badge-success' : 'badge-danger'}`}
                        onClick={() => handleToggleAvailability(item)}
                      >
                        {item.isAvailable !== false ? 'Available' : 'Unavailable'}
                      </button>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button type="button" className="btn btn-sm btn-secondary" onClick={() => openEditModal(item)}>
                          Edit
                        </button>
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => handleDelete(item)}>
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

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Food Item' : 'Add New Food Item'}
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="input-group">
            <label>Dish Name</label>
            <input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="admin-two-col" style={{ gap: '10px' }}>
            <div className="input-group">
              <label>Category</label>
              <select className="input-field sort-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {foodCategories.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="input-group">
              <label>Type</label>
              <select className="input-field sort-select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="veg">Veg</option>
                <option value="nonveg">Non-Veg</option>
              </select>
            </div>
          </div>
          <div className="admin-two-col" style={{ gap: '10px' }}>
            <div className="input-group">
              <label>Price (₹)</label>
              <input type="number" min="0" className="input-field" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
            </div>
            <div className="input-group">
              <label>Restaurant</label>
              <input className="input-field" value={form.restaurant} onChange={(e) => setForm({ ...form, restaurant: e.target.value })} required />
            </div>
          </div>
          <div className="input-group">
            <label>Description</label>
            <textarea className="input-field" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} />
            Available for ordering
          </label>
          <div className="rate-modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Item'}</button>
          </div>
        </form>
      </Modal>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </VendorLayout>
  );
}
