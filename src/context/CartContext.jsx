// CartContext.jsx
// User-isolated shopping carts in localStorage, with orders and ride bookings persisted in MongoDB.

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import {
  getOrdersApi,
  createOrderApi,
  rateOrderApi,
  cancelOrderApi,
  getMyRideBookingsApi,
  createRideBookingApi,
  cancelRideBookingApi,
  getMySosApi,
  createSosApi,
  cancelSosApi,
} from '../services/api';

const CartContext = createContext(null);

function buildKey(userId, dataKey) {
  if (!userId) return null;
  return `elitex_${dataKey}_${userId}`;
}

function loadFromStorage(key) {
  if (!key) return [];
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveToStorage(key, data) {
  if (!key) return;
  localStorage.setItem(key, JSON.stringify(data));
}

function normalizeOrder(order) {
  return {
    ...order,
    id: order.orderNumber || order._id || order.id,
    items: (order.items || []).map((item) => ({
      ...item,
      id: item.itemId || item.id,
    })),
  };
}

function normalizeRideBooking(booking) {
  return {
    ...booking,
    id: booking.bookingNumber || booking._id || booking.id,
  };
}

function normalizeSos(sos) {
  return {
    ...sos,
    id: sos.requestNumber || sos._id || sos.id,
  };
}

export function CartProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.email || user?.id?.toString() || null;

  const [foodCart, setFoodCart] = useState([]);
  const [groceryCart, setGroceryCart] = useState([]);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [rideBookings, setRideBookings] = useState([]);
  const [rideBookingsLoading, setRideBookingsLoading] = useState(false);
  const [rideBookingsError, setRideBookingsError] = useState('');
  const [sosBookings, setSosBookings] = useState([]);
  const [sosLoading, setSosLoading] = useState(false);
  const [sosError, setSosError] = useState('');

  const fetchOrders = useCallback(async () => {
    if (!userId) {
      setOrders([]);
      setOrdersLoading(false);
      setOrdersError('');
      return;
    }

    const token = localStorage.getItem('elitex_token');
    if (!token) {
      setOrders([]);
      setOrdersLoading(false);
      setOrdersError('Authentication required. Please log in again to view your orders.');
      return;
    }

    setOrdersLoading(true);
    setOrdersError('');
    try {
      const data = await getOrdersApi();
      setOrders(Array.isArray(data?.orders) ? data.orders.map(normalizeOrder) : []);
    } catch (err) {
      // Never fall back to stale localStorage orders when MongoDB API fails
      setOrders([]);
      setOrdersError(err?.message || 'Unable to load your orders. Please try again.');
    } finally {
      setOrdersLoading(false);
    }
  }, [userId]);

  const fetchRideBookings = useCallback(async () => {
    if (!userId || !localStorage.getItem('elitex_token')) {
      setRideBookings([]);
      setRideBookingsLoading(false);
      setRideBookingsError('');
      return;
    }
    setRideBookingsLoading(true);
    setRideBookingsError('');
    try {
      const data = await getMyRideBookingsApi();
      setRideBookings(Array.isArray(data?.bookings) ? data.bookings.map(normalizeRideBooking) : []);
    } catch (err) {
      setRideBookings([]);
      setRideBookingsError(err?.message || 'Unable to load your ride bookings.');
    } finally {
      setRideBookingsLoading(false);
    }
  }, [userId]);

  const fetchSosBookings = useCallback(async () => {
    if (!userId || !localStorage.getItem('elitex_token')) {
      setSosBookings([]);
      setSosLoading(false);
      setSosError('');
      return;
    }
    setSosLoading(true);
    setSosError('');
    try {
      const data = await getMySosApi();
      setSosBookings(Array.isArray(data?.requests) ? data.requests.map(normalizeSos) : []);
    } catch (err) {
      setSosBookings([]);
      setSosError(err?.message || 'Unable to load SOS requests.');
    } finally {
      setSosLoading(false);
    }
  }, [userId]);

  // Load user-specific carts from localStorage and orders/rides/SOS from MongoDB API
  useEffect(() => {
    if (userId) {
      setFoodCart(loadFromStorage(buildKey(userId, 'food_cart')));
      setGroceryCart(loadFromStorage(buildKey(userId, 'grocery_cart')));

      let active = true;
      const token = localStorage.getItem('elitex_token');

      if (!token) {
        setOrders([]);
        setOrdersLoading(false);
        setOrdersError('Authentication required. Please log in again to view your orders.');
      } else if (user?.role && user.role !== 'STUDENT') {
        setOrders([]);
        setOrdersLoading(false);
        setOrdersError('');
      } else {
        setOrders([]);
        setOrdersLoading(true);
        setOrdersError('');

        getOrdersApi()
          .then((data) => {
            if (active) {
              setOrders(Array.isArray(data?.orders) ? data.orders.map(normalizeOrder) : []);
              setOrdersError('');
              setOrdersLoading(false);
            }
          })
          .catch((err) => {
            if (active) {
              // MongoDB is the sole source of truth for orders; surface API error instead of stale localStorage
              setOrders([]);
              setOrdersError(err?.message || 'Unable to load your orders. Please try again.');
              setOrdersLoading(false);
            }
          });
      }

      if (token && (!user?.role || user.role === 'STUDENT')) {
        setRideBookingsLoading(true);
        getMyRideBookingsApi()
          .then((data) => {
            if (active) {
              setRideBookings(Array.isArray(data?.bookings) ? data.bookings.map(normalizeRideBooking) : []);
              setRideBookingsError('');
              setRideBookingsLoading(false);
            }
          })
          .catch((err) => {
            if (active) {
              setRideBookings([]);
              setRideBookingsError(err?.message || 'Unable to load your ride bookings.');
              setRideBookingsLoading(false);
            }
          });

        setSosLoading(true);
        getMySosApi()
          .then((data) => {
            if (active) {
              setSosBookings(Array.isArray(data?.requests) ? data.requests.map(normalizeSos) : []);
              setSosError('');
              setSosLoading(false);
            }
          })
          .catch((err) => {
            if (active) {
              setSosBookings([]);
              setSosError(err?.message || 'Unable to load SOS requests.');
              setSosLoading(false);
            }
          });
      } else {
        setRideBookings([]);
        setSosBookings([]);
        setSosLoading(false);
        setSosError('');
      }

      return () => {
        active = false;
      };
    } else {
      setFoodCart([]);
      setGroceryCart([]);
      setOrders([]);
      setOrdersLoading(false);
      setOrdersError('');
      setRideBookings([]);
      setRideBookingsLoading(false);
      setRideBookingsError('');
      setSosBookings([]);
      setSosLoading(false);
      setSosError('');
    }
  }, [userId, user?.role]);

  // ---- Food Cart Actions ----
  const addToFoodCart = (item) => {
    setFoodCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      const updated = existing
        ? prev.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i))
        : [...prev, { ...item, qty: 1 }];
      saveToStorage(buildKey(userId, 'food_cart'), updated);
      return updated;
    });
  };

  const removeFromFoodCart = (id) => {
    setFoodCart((prev) => {
      const updated = prev.filter((i) => i.id !== id);
      saveToStorage(buildKey(userId, 'food_cart'), updated);
      return updated;
    });
  };

  const updateFoodQty = (id, qty) => {
    if (qty <= 0) {
      removeFromFoodCart(id);
      return;
    }
    setFoodCart((prev) => {
      const updated = prev.map((i) => (i.id === id ? { ...i, qty } : i));
      saveToStorage(buildKey(userId, 'food_cart'), updated);
      return updated;
    });
  };

  const clearFoodCart = () => {
    setFoodCart([]);
    saveToStorage(buildKey(userId, 'food_cart'), []);
  };

  // ---- Grocery Cart Actions ----
  const addToGroceryCart = (item) => {
    setGroceryCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      const updated = existing
        ? prev.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i))
        : [...prev, { ...item, qty: 1 }];
      saveToStorage(buildKey(userId, 'grocery_cart'), updated);
      return updated;
    });
  };

  const removeFromGroceryCart = (id) => {
    setGroceryCart((prev) => {
      const updated = prev.filter((i) => i.id !== id);
      saveToStorage(buildKey(userId, 'grocery_cart'), updated);
      return updated;
    });
  };

  const updateGroceryQty = (id, qty) => {
    if (qty <= 0) {
      removeFromGroceryCart(id);
      return;
    }
    setGroceryCart((prev) => {
      const updated = prev.map((i) => (i.id === id ? { ...i, qty } : i));
      saveToStorage(buildKey(userId, 'grocery_cart'), updated);
      return updated;
    });
  };

  const clearGroceryCart = () => {
    setGroceryCart([]);
    saveToStorage(buildKey(userId, 'grocery_cart'), []);
  };

  // ---- Ride Bookings (persisted to MongoDB) ----
  const addRideBooking = async (booking) => {
    const data = await createRideBookingApi(booking);
    const saved = normalizeRideBooking(data.booking);
    setRideBookings((prev) => [saved, ...prev]);
    return saved;
  };

  const cancelRideBooking = async (bookingId) => {
    const data = await cancelRideBookingApi(bookingId);
    const updated = normalizeRideBooking(data.booking);
    setRideBookings((prev) =>
      prev.map((b) => (b._id === updated._id || b.id === updated.id ? updated : b))
    );
    return updated;
  };

  // ---- SOS Requests (persisted to MongoDB) ----
  const addSosBooking = async (payload) => {
    const data = await createSosApi(payload);
    const saved = normalizeSos(data.sos);
    setSosBookings((prev) => [saved, ...prev]);
    setSosError('');
    return saved;
  };

  const cancelSosBooking = async (sosId) => {
    const data = await cancelSosApi(sosId);
    const updated = normalizeSos(data.sos);
    setSosBookings((prev) =>
      prev.map((s) => (s._id === updated._id || s.id === updated.id ? updated : s))
    );
    return updated;
  };

  // ---- Orders (persisted to MongoDB) ----
  const placeOrder = async (type, cartItems) => {
    const data = await createOrderApi(type, cartItems);
    const savedOrder = normalizeOrder(data.order);
    setOrders((prev) => [savedOrder, ...prev]);
    setOrdersError('');
    if (type === 'food') clearFoodCart();
    if (type === 'grocery') clearGroceryCart();
    return savedOrder;
  };

  const cancelOrder = async (orderId) => {
    const data = await cancelOrderApi(orderId);
    const updatedOrder = normalizeOrder(data.order);
    setOrders((prev) =>
      prev.map((o) =>
        o._id === updatedOrder._id || o.id === updatedOrder.id ? updatedOrder : o
      )
    );
    return updatedOrder;
  };

  const rateOrder = async (orderId, rating, review) => {
    const data = await rateOrderApi(orderId, rating, review);
    const updatedOrder = normalizeOrder(data.order);
    setOrders((prev) =>
      prev.map((o) =>
        o._id === updatedOrder._id || o.id === updatedOrder.id ? updatedOrder : o
      )
    );
    return updatedOrder;
  };

  const foodCartTotal = foodCart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const groceryCartTotal = groceryCart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const totalCartItems =
    foodCart.reduce((s, i) => s + i.qty, 0) +
    groceryCart.reduce((s, i) => s + i.qty, 0);

  return (
    <CartContext.Provider
      value={{
        foodCart,
        addToFoodCart,
        removeFromFoodCart,
        updateFoodQty,
        clearFoodCart,
        foodCartTotal,

        groceryCart,
        addToGroceryCart,
        removeFromGroceryCart,
        updateGroceryQty,
        clearGroceryCart,
        groceryCartTotal,

        rideBookings,
        rideBookingsLoading,
        rideBookingsError,
        fetchRideBookings,
        addRideBooking,
        cancelRideBooking,

        sosBookings,
        sosLoading,
        sosError,
        fetchSosBookings,
        addSosBooking,
        cancelSosBooking,

        totalCartItems,
        orders,
        ordersLoading,
        ordersError,
        fetchOrders,
        placeOrder,
        cancelOrder,
        rateOrder,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
