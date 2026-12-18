// CampusMart.jsx — Weekly grocery pooling page backed by MongoDB API
import { useState, useEffect } from 'react';
import GroceryCard from '../components/GroceryCard';
import SkeletonCard from '../components/SkeletonCard';
import Modal from '../components/Modal';
import { groceryCategories } from '../data/groceryData';
import { getGroceriesApi } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useCart } from '../context/CartContext';
import '../styles/CampusMart.css';

export default function CampusMart() {
  const { addToGroceryCart } = useCart();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortBy, setSortBy] = useState('default');
  const [maxPrice, setMaxPrice] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const { t } = useLanguage();

  // Days until Sunday (next weekly order close)
  const today = new Date();
  const daysUntilSunday = (7 - today.getDay()) % 7 || 7;

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      getGroceriesApi({
        search: search.trim() || undefined,
        category: activeCategory !== 'All' ? activeCategory : undefined,
        sortBy: sortBy !== 'default' ? sortBy : undefined,
        maxPrice: maxPrice !== '' ? maxPrice : undefined,
        limit: 150,
      })
        .then((data) => {
          if (active) {
            const normalized = (data.items || []).map((item) => ({
              ...item,
              id: item.legacyId ?? item._id,
            }));
            setItems(normalized);
            setError('');
            setLoading(false);
          }
        })
        .catch((err) => {
          if (active) {
            setError(err.message || 'Failed to load grocery products.');
            setLoading(false);
          }
        });
    }, search || maxPrice ? 200 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, activeCategory, sortBy, maxPrice]);

  const filtered = items;

  const totalPoolSavings = items.reduce((s, i) => s + i.bulkSaving, 0);
  const totalPooledOrders = items.reduce((s, i) => s + (i.pooledOrders || 0), 0);

  return (
    <div className="mart-page">
      <div className="page-header">
        <div className="container">
          <h1>🛒 {t('mart.title')}</h1>
          <p>{t('mart.subtitle')}</p>
        </div>
      </div>

      <div className="container mart-body">
        {/* Pool info banner */}
        <div className="mart-pool-banner">
          <div className="pool-stat">
            <span className="pool-stat-icon">👥</span>
            <div>
              <strong>{totalPooledOrders} orders</strong>
              <span>pooled in catalog</span>
            </div>
          </div>
          <div className="pool-divider" />
          <div className="pool-stat">
            <span className="pool-stat-icon">💰</span>
            <div>
              <strong>₹{totalPoolSavings}+</strong>
              <span>total savings available</span>
            </div>
          </div>
          <div className="pool-divider" />
          <div className="pool-stat">
            <span className="pool-stat-icon">📅</span>
            <div>
              <strong>Order closes in {daysUntilSunday} day{daysUntilSunday !== 1 ? 's' : ''}</strong>
              <span>Every Sunday 8 PM</span>
            </div>
          </div>
          <div className="pool-divider" />
          <div className="pool-stat">
            <span className="pool-stat-icon">🏍️</span>
            <div>
              <strong>Tuesday delivery</strong>
              <span>Volunteer team delivers</span>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="search-wrapper">
          <span className="search-icon">🔍</span>
          <input
            id="mart-search"
            type="search"
            placeholder={t('mart.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Controls */}
        <div className="mart-controls">
          <div className="filter-pills">
            {groceryCategories.map((cat) => (
              <button
                key={cat}
                className={`pill ${activeCategory === cat ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat)}
                id={`mart-cat-${cat.toLowerCase().replace(/[^a-z]/g, '-')}`}
              >
                {cat}
              </button>
            ))}
          </div>
          <input
            type="number"
            min="0"
            className="input-field"
            style={{ width: '125px', padding: '8px 12px' }}
            placeholder="Max ₹"
            aria-label="Maximum grocery price"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
          <select
            id="mart-sort"
            className="sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="default">Sort: Default</option>
            <option value="popular">Most Pooled</option>
            <option value="saving">Highest Savings</option>
            <option value="price-asc">Price: Low → High</option>
            <option value="price-desc">Price: High → Low</option>
          </select>
        </div>

        {!loading && (
          <p className="results-count">
            <strong>{filtered.length}</strong> product{filtered.length !== 1 ? 's' : ''}
            {activeCategory !== 'All' && ` in "${activeCategory}"`}
          </p>
        )}

        {loading ? (
          <div className="grid-4">
            {Array(8).fill(null).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : error ? (
          <div className="empty-state">
            <span className="empty-icon">⚠️</span>
            <h3>Could not load groceries</h3>
            <p>{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">🛒</span>
            <h3>No products found</h3>
            <p>Try a different search or category.</p>
            <button className="btn btn-secondary" onClick={() => { setSearch(''); setActiveCategory('All'); setMaxPrice(''); setSortBy('default'); }}>
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="grid-4">
            {filtered.map((item) => (
              <div key={item.id} onClick={(e) => { if (!e.target.closest('button')) setSelectedItem(item); }} style={{ cursor: 'pointer' }}>
                <GroceryCard item={item} />
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem?.name || 'Product Details'}
      >
        {selectedItem && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {selectedItem.image && (
              <img
                src={selectedItem.image}
                alt={selectedItem.name}
                style={{ width: '100%', maxHeight: '220px', objectFit: 'cover', borderRadius: '12px' }}
              />
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="badge badge-primary">{selectedItem.category}</span>
              <span className={`badge ${selectedItem.inStock ? 'badge-success' : 'badge-danger'}`}>
                {selectedItem.inStock ? `${selectedItem.stock ?? 50} in stock` : 'Out of Stock'}
              </span>
            </div>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              {selectedItem.description || `${selectedItem.name} (${selectedItem.unit}) from ${selectedItem.brand || 'EliteMart Choice'}.`}
            </p>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ fontSize: '1.25rem' }}>₹{selectedItem.price}</strong>{' '}
                <small style={{ textDecoration: 'line-through', color: 'var(--text-muted)' }}>₹{selectedItem.mrp}</small>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Unit: {selectedItem.unit} · Pooled orders: {selectedItem.pooledOrders || 0}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!selectedItem.inStock}
                onClick={() => {
                  addToGroceryCart(selectedItem);
                  setSelectedItem(null);
                }}
              >
                {selectedItem.inStock ? '+ Add to Cart' : 'Out of Stock'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
