// VendorGroceries.jsx — Vendor-owned GroceryItem CRUD & stock updates
import { useState, useEffect, useCallback } from 'react';
import VendorLayout from '../../components/vendor/VendorLayout';
import Modal from '../../components/Modal';
import Toast from '../../components/Toast';
import LoadingSpinner from '../../components/LoadingSpinner';
import { groceryCategories } from '../../data/groceryData';
import {
  getVendorGroceriesApi,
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

export default function VendorGroceries() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyGroceryForm);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const loadGroceries = useCallback(() => {
    setLoading(true);
    setError('');
    getVendorGroceriesApi({
      search: search.trim() || undefined,
      category: category !== 'All' ? category : undefined,
    })
      .then((data) => {
        setItems(data.items || []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load your grocery products.');
        setLoading(false);
      });
  }, [search, category]);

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
      unit: item.unit || '1 kg',
      stock: String(item.stock ?? 50),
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
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        mrp: form.mrp !== '' ? Number(form.mrp) : Number(form.price),
        stock: Number(form.stock || 0),
      };
      if (editingId) {
        const res = await updateGroceryApi(editingId, payload);
        setItems((prev) => prev.map((g) => (g._id === editingId ? res.item : g)));
        setToast({ message: 'Grocery product updated.', type: 'success' });
      } else {
        const res = await createGroceryApi(payload);
        setItems((prev) => [res.item, ...prev]);
        setToast({ message: 'Grocery product added.', type: 'success' });
      }
      setModalOpen(false);
    } catch (err) {
      setToast({ message: err.message || 'Failed to save grocery product.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleStockAdjust = async (item, newStock) => {
    const qty = Math.max(0, Number(newStock));
    try {
      const res = await updateGroceryApi(item._id, { stock: qty, inStock: qty > 0 });
      setItems((prev) => prev.map((g) => (g._id === item._id ? res.item : g)));
      setToast({ message: `Stock updated for ${item.name}.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to update stock.', type: 'error' });
    }
  };

  const handleDelete = async (item) => {
    try {
      await deleteGroceryApi(item._id);
      setItems((prev) => prev.filter((g) => g._id !== item._id));
      setToast({ message: `${item.name} deleted.`, type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to delete product.', type: 'error' });
    }
  };

  return (
    <VendorLayout
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search your grocery products..."
    >
      <div className="admin-page-head">
        <div>
          <h1>My Grocery Products</h1>
          <p>Manage inventory, pricing, and stock levels for your EliteMart products.</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openAddModal}>
          + Add Grocery Item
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
          >
            {groceryCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading your grocery products..." />
        ) : error ? (
          <div className="admin-alert admin-alert-error">❌ {error}</div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">🛒</span>
            <h3>No grocery items owned yet</h3>
            <p>Click “+ Add Grocery Item” to publish your first product.</p>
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
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item._id}>
                    <td>
                      <strong>{item.name}</strong>
                      <div><small style={{ color: 'var(--text-muted)' }}>{item.unit} · {item.brand}</small></div>
                    </td>
                    <td>{item.category}</td>
                    <td><strong>₹{item.price}</strong> <small style={{ color: 'var(--text-muted)' }}>/ ₹{item.mrp}</small></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className={`badge ${item.inStock && item.stock > 0 ? 'badge-success' : 'badge-danger'}`}>
                          {item.stock} left
                        </span>
                        <button type="button" className="btn btn-sm btn-secondary" onClick={() => handleStockAdjust(item, (item.stock || 0) + 10)}>
                          +10
                        </button>
                      </div>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button type="button" className="btn btn-sm btn-secondary" onClick={() => openEditModal(item)}>Edit</button>
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => handleDelete(item)}>Delete</button>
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
        title={editingId ? 'Edit Grocery Item' : 'Add Grocery Item'}
      >
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="input-group">
            <label>Product Name</label>
            <input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="admin-two-col" style={{ gap: '10px' }}>
            <div className="input-group">
              <label>Category</label>
              <select className="input-field sort-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {groceryCategories.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="input-group">
              <label>Unit</label>
              <input className="input-field" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} required />
            </div>
          </div>
          <div className="admin-two-col" style={{ gap: '10px' }}>
            <div className="input-group">
              <label>Price (₹)</label>
              <input type="number" min="0" className="input-field" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
            </div>
            <div className="input-group">
              <label>MRP (₹)</label>
              <input type="number" min="0" className="input-field" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} />
            </div>
          </div>
          <div className="admin-two-col" style={{ gap: '10px' }}>
            <div className="input-group">
              <label>Stock Quantity</label>
              <input type="number" min="0" className="input-field" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
            </div>
            <div className="input-group">
              <label>Brand</label>
              <input className="input-field" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            </div>
          </div>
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
