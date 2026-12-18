// AdminGroceries.jsx — GroceryItem CRUD, stock management, and low-stock filtering
import { useState, useEffect, useCallback } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import Modal from '../../components/Modal';
import Toast from '../../components/Toast';
import LoadingSpinner from '../../components/LoadingSpinner';
import { groceryCategories } from '../../data/groceryData';
import {
  getAdminGroceriesApi,
  createGroceryApi,
  updateGroceryApi,
  deleteGroceryApi,
} from '../../services/api';

const emptyGroceryForm = {
  name: '',
  category: 'Staples',
  price: '',
  mrp: '',
  unit: '1 kg',
  stock: '50',
  brand: 'EliteMart Choice',
  image: '',
  description: '',
  inStock: true,
};

export default function AdminGroceries() {
  const [items, setItems] = useState([]);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyGroceryForm);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const loadGroceries = useCallback(() => {
    setLoading(true);
    setError('');
    getAdminGroceriesApi({
      search: search.trim() || undefined,
      category: category !== 'All' ? category : undefined,
      lowStock: onlyLowStock ? 'true' : undefined,
      limit: 200,
    })
      .then((data) => {
        setItems(data.items || []);
        setLowStockCount(data.lowStockCount || 0);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load grocery products.');
        setLoading(false);
      });
  }, [search, category, onlyLowStock]);

  useEffect(() => {
    const timer = setTimeout(loadGroceries, search ? 200 : 0);
    return () => clearTimeout(timer);
  }, [loadGroceries, search]);

  const openAddModal = () => {
    setEditingId(null);
    setForm(emptyGroceryForm);
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingId(item._id);
    setForm({
      name: item.name || '',
      category: item.category || 'Staples',
      price: String(item.price ?? ''),
      mrp: String(item.mrp ?? ''),
      unit: item.unit || '1 unit',
      stock: String(item.stock ?? 0),
      brand: item.brand || 'EliteMart Choice',
      image: item.image || '',
      description: item.description || '',
      inStock: item.inStock !== false,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || form.price === '' || !form.unit.trim()) {
      setToast({ message: 'Name, price, and unit are required.', type: 'error' });
      return;
    }

    setSaving(true);
    const priceNum = Number(form.price);
    const mrpNum = form.mrp !== '' ? Number(form.mrp) : priceNum;
    const stockNum = Number(form.stock) || 0;
    const payload = {
      name: form.name.trim(),
      category: form.category,
      price: priceNum,
      mrp: mrpNum,
      unit: form.unit.trim(),
      stock: stockNum,
      brand: form.brand.trim(),
      image: form.image.trim(),
      description: form.description.trim(),
      inStock: form.inStock && stockNum > 0,
    };

    try {
      if (editingId) {
        await updateGroceryApi(editingId, payload);
        setToast({ message: 'Grocery product updated.', type: 'success' });
      } else {
        await createGroceryApi(payload);
        setToast({ message: 'Grocery product created.', type: 'success' });
      }
      setModalOpen(false);
      loadGroceries();
    } catch (err) {
      setToast({ message: err.message || 'Failed to save grocery product.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (item) => {
    try {
      const nextInStock = !item.inStock;
      const res = await updateGroceryApi(item._id, { inStock: nextInStock });
      setItems((prev) => prev.map((g) => (g._id === item._id ? res.item : g)));
      setToast({
        message: `${item.name} marked ${nextInStock ? 'In Stock' : 'Out of Stock'}.`,
        type: 'success',
      });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update stock status.', type: 'error' });
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}" from EliteMart?`)) return;
    try {
      await deleteGroceryApi(item._id);
      setItems((prev) => prev.filter((g) => g._id !== item._id));
      setToast({ message: `${item.name} deleted.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to delete product.', type: 'error' });
    }
  };

  return (
    <AdminLayout
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search grocery products..."
    >
      <div className="admin-page-head">
        <div>
          <h1>Grocery Management</h1>
          <p>
            Manage EliteMart inventory, pricing, and low-stock alerts ({lowStockCount} low-stock items ≤ 15 units).
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAddModal}>
          + Add Grocery Product
        </button>
      </div>

      <div className="admin-panel">
        <div className="admin-toolbar">
          <input
            type="search"
            className="input-field admin-search-input"
            placeholder="Search by product name or brand..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input-field sort-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter groceries by category"
          >
            {groceryCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <label className="admin-checkbox-label">
            <input
              type="checkbox"
              checked={onlyLowStock}
              onChange={(e) => setOnlyLowStock(e.target.checked)}
            />
            <span>Low stock only (≤ 15)</span>
          </label>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading grocery inventory..." />
        ) : error ? (
          <div className="admin-alert admin-alert-error">❌ {error}</div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">🛒</span>
            <h3>No grocery products found</h3>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price / MRP</th>
                  <th>Stock</th>
                  <th>Availability</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const isLow = item.stock <= 15;
                  return (
                    <tr key={item._id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          {item.image && <img src={item.image} alt={item.name} className="admin-thumb" />}
                          <div>
                            <strong>{item.name}</strong>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                              {item.unit} · {item.brand}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{item.category}</td>
                      <td>
                        <strong>₹{item.price}</strong>{' '}
                        <small style={{ textDecoration: 'line-through', color: 'var(--text-muted)' }}>
                          ₹{item.mrp}
                        </small>
                      </td>
                      <td>
                        <span className={`badge ${isLow ? 'badge-orange' : 'badge-primary'}`}>
                          {item.stock} units {isLow ? '(Low)' : ''}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`badge ${item.inStock ? 'badge-success' : 'badge-danger'}`}
                          style={{ border: 'none', cursor: 'pointer' }}
                          onClick={() => handleToggleStock(item)}
                        >
                          {item.inStock ? 'In Stock' : 'Out of Stock'}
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
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Grocery Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingId ? '✏️ Edit Grocery Product' : '➕ Add Grocery Product'}
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="admin-form-grid">
            <div className="input-group">
              <label>Product Name *</label>
              <input
                type="text"
                className="input-field"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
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
                {groceryCategories.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label>Selling Price (₹) *</label>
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
              <label>MRP (₹)</label>
              <input
                type="number"
                min="0"
                className="input-field"
                value={form.mrp}
                onChange={(e) => setForm((p) => ({ ...p, mrp: e.target.value }))}
              />
            </div>
            <div className="input-group">
              <label>Unit *</label>
              <input
                type="text"
                className="input-field"
                value={form.unit}
                onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                required
              />
            </div>
            <div className="input-group">
              <label>Stock Quantity</label>
              <input
                type="number"
                min="0"
                className="input-field"
                value={form.stock}
                onChange={(e) => setForm((p) => ({ ...p, stock: e.target.value }))}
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

          <label className="admin-checkbox-label">
            <input
              type="checkbox"
              checked={form.inStock}
              onChange={(e) => setForm((p) => ({ ...p, inStock: e.target.checked }))}
            />
            <span>Available / In Stock</span>
          </label>

          <div className="rate-modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </Modal>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </AdminLayout>
  );
}
