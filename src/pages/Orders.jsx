// Orders.jsx — Order history page with MongoDB persistence & Rate Order modal
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import '../styles/Orders.css';

export default function Orders() {
  const { user } = useAuth();
  const { orders, ordersLoading, ordersError, fetchOrders, rateOrder, cancelOrder } = useCart();
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    if (user?.role && user.role !== 'STUDENT') {
      fetchOrders();
    }
  }, [user?.role, fetchOrders]);

  const [ratingOrder, setRatingOrder] = useState(null);
  const [selectedStars, setSelectedStars] = useState(5);
  const [hoverStars, setHoverStars] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [toast, setToast] = useState(null);

  const openRateModal = (order) => {
    setRatingOrder(order);
    setSelectedStars(5);
    setHoverStars(0);
    setReviewText('');
    setModalError('');
  };

  const closeRateModal = () => {
    if (submitting) return;
    setRatingOrder(null);
    setModalError('');
  };

  const handleSubmitRating = async (e) => {
    e.preventDefault();
    if (!ratingOrder) return;
    if (selectedStars < 1 || selectedStars > 5) {
      setModalError('Please select a star rating from 1 to 5.');
      return;
    }

    setSubmitting(true);
    setModalError('');

    try {
      await rateOrder(ratingOrder._id || ratingOrder.id, selectedStars, reviewText);
      setRatingOrder(null);
      setToast({ message: `Thanks! You rated ${ratingOrder.id} (${selectedStars}/5 ⭐).`, type: 'success' });
    } catch (error) {
      const msg = error.message || 'Failed to submit rating.';
      setModalError(msg);
      setToast({ message: msg, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async (order) => {
    const targetId = order._id || order.id;
    setCancellingId(targetId);
    try {
      await cancelOrder(targetId);
      setToast({ message: `Order ${order.id} cancelled.`, type: 'success' });
    } catch (error) {
      setToast({ message: error.message || 'Failed to cancel order.', type: 'error' });
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <>
      <div className="orders-page">
        <div className="page-header">
          <div className="container">
            <h1>📦 My Orders</h1>
            <p>Your complete order history</p>
          </div>
        </div>

        <div className="container orders-body">
          {ordersLoading ? (
            <LoadingSpinner message="Loading your orders..." />
          ) : ordersError ? (
            <div className="empty-state" role="alert">
              <span className="empty-icon">⚠️</span>
              <h3>Could not load orders</h3>
              <p>{ordersError}</p>
              <div className="flex-center gap-16 mt-16">
                <button type="button" className="btn btn-primary" onClick={fetchOrders}>
                  ↻ Retry
                </button>
              </div>
            </div>
          ) : orders.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">📭</span>
              <h3>No orders yet</h3>
              <p>Place your first order from EliteEats or EliteMart!</p>
              <div className="flex-center gap-16 mt-16">
                <Link to="/eats" className="btn btn-primary">🍱 Order Food</Link>
                <Link to="/mart" className="btn btn-secondary">🛒 Shop Mart</Link>
              </div>
            </div>
          ) : (
            <div className="orders-list">
              {orders.map((order) => (
                <div key={order.id} className="order-card card">
                  <div className="order-card-header">
                    <div className="order-type-icon">
                      {order.type === 'food' ? '🍱' : '🛒'}
                    </div>
                    <div className="order-header-info">
                      <h4 className="order-id">{order.id}</h4>
                      <span className="order-date">{order.date}</span>
                    </div>
                    <div className="order-header-right">
                      <span className={`badge badge-${order.status === 'Confirmed' ? 'success' : 'primary'}`}>
                        {order.status}
                      </span>
                      <span className="order-total">₹{order.total}</span>
                    </div>
                  </div>

                  <div className="order-items-preview">
                    {order.items.slice(0, 4).map((item) => (
                      <div key={item.id} className="order-item-chip">
                        <img src={item.image} alt={item.name} className="order-chip-img" />
                        <span>{item.name} × {item.qty}</span>
                      </div>
                    ))}
                    {order.items.length > 4 && (
                      <span className="order-more">+{order.items.length - 4} more</span>
                    )}
                  </div>

                  {order.rating && (
                    <div className="order-rating-display">
                      <span className="order-rating-stars" aria-label={`Rated ${order.rating} out of 5`}>
                        {'★'.repeat(order.rating)}{'☆'.repeat(5 - order.rating)}
                      </span>
                      <span className="order-rating-score">{order.rating}/5</span>
                      {order.ratingStatus === 'hidden' ? (
                        <span className="badge badge-danger" style={{ fontSize: '0.75rem' }}>
                          Review hidden by moderator{order.moderationNote ? `: ${order.moderationNote}` : ''}
                        </span>
                      ) : (
                        <>
                          {order.review && (
                            <span className="order-rating-review">“{order.review}”</span>
                          )}
                          {order.ratingStatus === 'flagged' && (
                            <span className="badge badge-warning" style={{ fontSize: '0.75rem' }}>
                              Flagged for review
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  <div className="order-card-footer">
                    <div className="order-type-badge">
                      <span className={`badge ${order.type === 'food' ? 'badge-danger' : 'badge-success'}`}>
                        {order.type === 'food' ? 'EliteEats' : 'EliteMart'}
                      </span>
                      <span className="order-item-count">{order.items.reduce((s, i) => s + i.qty, 0)} items</span>
                    </div>
                    <div className="order-actions">
                      {order.status === 'Confirmed' && (
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          disabled={cancellingId === (order._id || order.id)}
                          onClick={() => handleCancelOrder(order)}
                        >
                          {cancellingId === (order._id || order.id) ? 'Cancelling...' : 'Cancel Order'}
                        </button>
                      )}
                      {order.rating ? (
                        <span className="badge badge-success rated-pill">★ Rated {order.rating}/5</span>
                      ) : order.status !== 'Cancelled' ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => openRateModal(order)}
                        >
                          ⭐ Rate Order
                        </button>
                      ) : null}
                      <Link to={order.type === 'food' ? '/eats' : '/mart'} className="btn btn-sm btn-primary">
                        Reorder →
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Rate Order Modal */}
      <Modal
        isOpen={Boolean(ratingOrder)}
        onClose={closeRateModal}
        title="⭐ Rate Your Order"
      >
        {ratingOrder && (
          <form onSubmit={handleSubmitRating} className="rate-modal-form">
            <div className="rate-order-meta">
              <strong>{ratingOrder.id}</strong>
              <span>
                {ratingOrder.items.map((i) => `${i.name} × ${i.qty}`).slice(0, 2).join(', ')}
                {ratingOrder.items.length > 2 ? ` +${ratingOrder.items.length - 2} more` : ''}
              </span>
            </div>

            <div className="rate-stars-group">
              <label>Your Rating</label>
              <div className="rate-stars-row" role="radiogroup" aria-label="Order star rating">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= (hoverStars || selectedStars);
                  return (
                    <button
                      key={star}
                      type="button"
                      className={`rate-star-btn ${active ? 'active' : ''}`}
                      onClick={() => setSelectedStars(star)}
                      onMouseEnter={() => setHoverStars(star)}
                      onMouseLeave={() => setHoverStars(0)}
                      aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                      aria-pressed={selectedStars === star}
                    >
                      ★
                    </button>
                  );
                })}
                <span className="rate-stars-label">{hoverStars || selectedStars} / 5</span>
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="order-review-input">Written Review (optional)</label>
              <textarea
                id="order-review-input"
                className="input-field rate-review-textarea"
                rows={3}
                maxLength={500}
                placeholder="Share how the food, packaging, or delivery was..."
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
              />
            </div>

            {modalError && (
              <div className="auth-error" role="alert">❌ {modalError}</div>
            )}

            <div className="rate-modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={closeRateModal}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Submitting...' : 'Submit Rating'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
