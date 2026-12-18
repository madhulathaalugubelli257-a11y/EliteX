// CampusEats.jsx — Food ordering page with backend search, filter, sort, and View All listing
import { useState, useEffect } from 'react';
import FoodCard from '../components/FoodCard';
import SkeletonCard from '../components/SkeletonCard';
import { foodCategories } from '../data/foodData';
import { getFoodsApi } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import '../styles/CampusEats.css';

const normalizeFood = (item) => ({
  ...item,
  id: item.legacyId ?? item._id,
});

export default function CampusEats() {
  const [curatedItems, setCuratedItems] = useState([]);
  const [filteredItems, setFilteredItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortBy, setSortBy] = useState('default');
  const [showVegOnly, setShowVegOnly] = useState(false);
  const [showAllMenu, setShowAllMenu] = useState(false);
  const { t } = useLanguage();

  const isBrowsingMode =
    !showAllMenu &&
    search.trim() === '' &&
    activeCategory === 'All' &&
    !showVegOnly &&
    sortBy === 'default';

  // Load initial catalog for curated browsing sections
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getFoodsApi({ limit: 300 })
      .then((data) => {
        if (active) {
          const normalized = (data.items || []).map(normalizeFood);
          setCuratedItems(normalized);
          setFilteredItems(normalized);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Failed to load food items.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Query backend API whenever search, category, veg-only, sort, or View All changes
  useEffect(() => {
    if (isBrowsingMode) {
      setFilteredItems(curatedItems);
      setSearching(false);
      return;
    }

    let active = true;
    const timer = setTimeout(() => {
      setSearching(true);
      setError('');

      getFoodsApi({
        search: search.trim() || undefined,
        category: activeCategory !== 'All' ? activeCategory : undefined,
        type: showVegOnly ? 'veg' : undefined,
        sortBy: sortBy !== 'default' ? sortBy : undefined,
        limit: 300,
      })
        .then((data) => {
          if (active) {
            setFilteredItems((data.items || []).map(normalizeFood));
            setSearching(false);
          }
        })
        .catch((err) => {
          if (active) {
            setError(err.message || 'Failed to filter food items.');
            setSearching(false);
          }
        });
    }, search ? 200 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, activeCategory, showVegOnly, sortBy, showAllMenu, isBrowsingMode, curatedItems]);

  const handleResetFilters = () => {
    setSearch('');
    setActiveCategory('All');
    setShowVegOnly(false);
    setSortBy('default');
    setShowAllMenu(false);
  };

  const handleViewAll = (preset = {}) => {
    setShowAllMenu(true);
    if (preset.category) setActiveCategory(preset.category);
    if (preset.sortBy) setSortBy(preset.sortBy);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Curated section slices for default browsing mode
  const popularItems = curatedItems.filter((i) => i.isPopular && i.isRecommended).slice(0, 6);
  const bestBiryanis = curatedItems
    .filter((i) => i.category === 'Rice & Biryani' && i.subCategory?.includes('Biryani'))
    .slice(0, 6);
  const eveningSnacks = curatedItems
    .filter((i) => i.category === 'Snacks' || i.category === 'Street Food')
    .slice(0, 6);
  const budgetMeals = curatedItems
    .filter((i) => i.price < 100 && i.category !== 'Beverages')
    .slice(0, 6);
  const topRated = curatedItems.filter((i) => i.rating >= 4.8).slice(0, 6);

  const renderSection = (title, data, emoji, preset) => (
    <div className="eats-section">
      <div className="section-header">
        <h2>{emoji} {title}</h2>
        <button
          type="button"
          className="view-all-btn"
          onClick={() => handleViewAll(preset)}
        >
          View All →
        </button>
      </div>
      <div className="horizontal-scroll-container">
        {data.map((item) => (
          <div key={item.id} className="scroll-item">
            <FoodCard item={item} />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="eats-page">
      {/* Page header */}
      <div className="page-header">
        <div className="container">
          <h1>🍱 {t('eats.title')}</h1>
          <p>{t('eats.subtitle')}</p>
        </div>
      </div>

      <div className="container eats-body">
        {/* Delivery banner */}
        <div className="delivery-banner">
          <span>🏍️</span>
          <span>Flat <strong>₹15</strong> delivery on all orders · Est. 15–30 min</span>
          <span className="delivery-badge">GROUP ORDER</span>
        </div>

        {/* Search */}
        <div className="search-wrapper">
          <span className="search-icon">🔍</span>
          <input
            id="eats-search"
            type="search"
            placeholder={t('eats.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search food items"
          />
        </div>

        {/* Filters row */}
        <div className="eats-controls">
          <div className="filter-pills-scroll">
            {foodCategories.map((cat) => (
              <button
                key={cat}
                className={`pill ${activeCategory === cat ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat)}
                id={`filter-${cat.toLowerCase().replace(/\s/g, '-')}`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="eats-right-controls">
            <label className="veg-toggle">
              <input
                id="veg-only-toggle"
                type="checkbox"
                checked={showVegOnly}
                onChange={(e) => setShowVegOnly(e.target.checked)}
              />
              <span className="veg-toggle-pill">🟢 {t('eats.vegOnly')}</span>
            </label>

            <select
              id="eats-sort"
              className="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort food items"
            >
              <option value="default">Relevance</option>
              <option value="rating">Rating</option>
              <option value="price-asc">Price: Low → High</option>
              <option value="price-desc">Price: High → Low</option>
              <option value="time">Delivery Time</option>
              <option value="popularity">Popularity</option>
            </select>
          </div>
        </div>

        {loading || searching ? (
          <div className="grid-3">
            {Array(6).fill(null).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : error ? (
          <div className="empty-state">
            <span className="empty-icon">⚠️</span>
            <h3>Could not load menu</h3>
            <p>{error}</p>
          </div>
        ) : isBrowsingMode ? (
          <div className="eats-sections-wrapper">
            {renderSection('Popular Near Campus', popularItems, '🔥', { sortBy: 'popularity' })}
            {renderSection('Top Rated Picks', topRated, '🌟', { sortBy: 'rating' })}
            {renderSection('Budget Meals Under ₹99', budgetMeals, '💰', { sortBy: 'price-asc' })}
            {renderSection('Best Biryanis', bestBiryanis, '🍗', { category: 'Rice & Biryani' })}
            {renderSection('Evening Snacks', eveningSnacks, '☕', { category: 'Snacks' })}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">🍽️</span>
            <h3>No items found</h3>
            <p>Try changing your search or removing filters.</p>
            <button className="btn btn-secondary" onClick={handleResetFilters}>
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            <div className="results-bar">
              <p className="results-count">
                Showing <strong>{filteredItems.length}</strong> item{filteredItems.length !== 1 ? 's' : ''}
                {activeCategory !== 'All' && ` in "${activeCategory}"`}
              </p>
              <button
                type="button"
                className="view-all-btn"
                onClick={handleResetFilters}
              >
                ← Back to Highlights
              </button>
            </div>
            <div className="grid-3">
              {filteredItems.map((item) => (
                <FoodCard key={item.id} item={item} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
