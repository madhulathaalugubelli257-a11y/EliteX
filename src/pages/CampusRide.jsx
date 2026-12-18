// CampusRide.jsx — Multi-step ride booking flow (Uber/Ola style, college-level React)
//
// STEP FLOW:
//   LOCATION → SEARCHING (2s animation) → VEHICLE → SUMMARY → SUCCESS
//
// State lives here; child components receive only what they need as props.
// Ride history is persisted per-user via CartContext.addRideBooking().

import { useState, useEffect } from 'react';
import { Link }                from 'react-router-dom';

import LocationPicker   from '../components/LocationPicker';
import RideTypeSelector from '../components/RideTypeSelector';
import RideSummary      from '../components/RideSummary';
import RideCard         from '../components/RideCard';
import Modal            from '../components/Modal';
import Toast            from '../components/Toast';
import LoadingSpinner   from '../components/LoadingSpinner';
import EmergencyModal   from '../components/EmergencyModal';
import SOSButton        from '../components/SOSButton';

import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { getRidesApi, createRideApi, deleteRideApi } from '../services/api';
import '../styles/RideFlow.css';
import '../styles/CampusRide.css'; // keep SOS banner styles

// ── Step constants ─────────────────────────────────────────────────────────
const STEP = {
  LOCATION:  'LOCATION',
  SEARCHING: 'SEARCHING',
  VEHICLE:   'VEHICLE',
  SUMMARY:   'SUMMARY',
  SUCCESS:   'SUCCESS',
};

// ── Step progress config ───────────────────────────────────────────────────
const STEPS_CONFIG = [
  { key: STEP.LOCATION,  label: 'Route'    },
  { key: STEP.VEHICLE,   label: 'Vehicle'  },
  { key: STEP.SUMMARY,   label: 'Summary'  },
  { key: STEP.SUCCESS,   label: 'Confirm'  },
];

const STEP_ORDER = [STEP.LOCATION, STEP.VEHICLE, STEP.SUMMARY, STEP.SUCCESS];

// ── Step Progress Bar ──────────────────────────────────────────────────────
function StepBar({ currentStep }) {
  const currentIdx = STEP_ORDER.indexOf(currentStep);

  return (
    <div className="ride-steps">
      {STEPS_CONFIG.map((s, i) => {
        const idx    = STEP_ORDER.indexOf(s.key);
        const done   = idx < currentIdx;
        const active = idx === currentIdx;

        return (
          <div key={s.key} className="step-item">
            {i > 0 && <div className={`step-connector ${done || active ? 'done' : ''}`} />}
            <div className={`step-circle ${done ? 'done' : ''} ${active ? 'active' : ''}`}>
              {done ? '✓' : i + 1}
            </div>
            <span className={`step-label ${done ? 'done' : ''} ${active ? 'active' : ''}`}>
              {s.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ── Searching animation screen ─────────────────────────────────────────────
function SearchingScreen() {
  return (
    <div className="searching-overlay">
      <div className="searching-pulse">🛵</div>
      <p className="searching-text">Finding rides near you…</p>
      <p className="searching-sub">Checking availability from student drivers</p>
    </div>
  );
}

// ── Success screen ─────────────────────────────────────────────────────────
function SuccessScreen({ booking, onBookAgain }) {
  return (
    <div className="booking-success-page">
      <div className="success-anim">🎉</div>
      <h2 className="success-title">Ride Booked!</h2>
      <p className="success-sub">
        <strong>{booking.driverName}</strong> will reach your pickup in ~{booking.eta} min
      </p>

      <div className="success-detail-card">
        <div className="sdc-header">
          <span className="sdc-id">Booking ID: {booking.id}</span>
          <span className="sdc-status">Confirmed ✓</span>
        </div>
        <div className="sdc-rows">
          <div className="sdc-row">
            <span>Pickup</span>
            <span>{booking.pickupName}</span>
          </div>
          <div className="sdc-row">
            <span>Destination</span>
            <span>{booking.destName}</span>
          </div>
          <div className="sdc-row">
            <span>Vehicle</span>
            <span>{booking.vehicleName} · {booking.sharingLabel}</span>
          </div>
          <div className="sdc-row">
            <span>Driver</span>
            <span>{booking.driverName}</span>
          </div>
          <div className="sdc-row">
            <span>Fare</span>
            <span style={{ color: 'var(--primary)', fontWeight: 900 }}>₹{booking.fare}</span>
          </div>
          <div className="sdc-row">
            <span>ETA</span>
            <span>~{booking.eta} min</span>
          </div>
        </div>
      </div>

      <div className="success-actions">
        <button className="btn btn-secondary" onClick={onBookAgain}>+ Book Another</button>
        <Link to="/dashboard" className="btn btn-primary">Go to Dashboard →</Link>
      </div>
    </div>
  );
}

// ── Main CampusRide page ───────────────────────────────────────────────────
export default function CampusRide() {
  const { user } = useAuth();
  const { addRideBooking } = useCart();
  const { t } = useLanguage();

  // ---- published MongoDB rides state ----
  const [rides, setRides] = useState([]);
  const [ridesLoading, setRidesLoading] = useState(true);
  const [ridesError, setRidesError] = useState('');
  const [rideSearch, setRideSearch] = useState('');
  const [rideDate, setRideDate] = useState('');
  const [rideTime, setRideTime] = useState('');
  const [maxFare, setMaxFare] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [toast, setToast] = useState(null);
  const [publishForm, setPublishForm] = useState({
    vehicle: '',
    vehicleNumber: '',
    from: '',
    to: '',
    date: '',
    time: '',
    totalSeats: '3',
    farePerSeat: '',
    pooling: true,
    route: 'Inter-Campus',
  });

  // ---- step state ----
  const [step, setStep] = useState(STEP.LOCATION);

  // ---- location state ----
  const [pickup,      setPickup]      = useState(null);
  const [destination, setDestination] = useState(null);

  // ---- vehicle + sharing state ----
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [selectedSharing, setSelectedSharing] = useState(null);
  const [fare,             setFare]            = useState(null);
  const [distance,         setDistance]        = useState(null);

  // ---- final booking object ----
  const [booking, setBooking] = useState(null);

  // ---- SOS ----
  const [isEmergencyOpen, setIsEmergencyOpen] = useState(false);

  // Fetch published MongoDB rides with backend search & filter query parameters
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      getRidesApi({
        search: rideSearch.trim() || undefined,
        date: rideDate.trim() || undefined,
        time: rideTime.trim() || undefined,
        maxFare: maxFare !== '' ? maxFare : undefined,
        availableOnly: availableOnly ? 'true' : undefined,
      })
        .then((data) => {
          if (active) {
            setRides((data.rides || []).map((r) => ({ ...r, id: r.legacyId ?? r._id })));
            setRidesError('');
            setRidesLoading(false);
          }
        })
        .catch((err) => {
          if (active) {
            setRidesError(err.message || 'Failed to load published rides.');
            setRidesLoading(false);
          }
        });
    }, rideSearch || rideDate || rideTime || maxFare ? 200 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [rideSearch, rideDate, rideTime, maxFare, availableOnly]);

  const handlePublishRide = async (e) => {
    e.preventDefault();
    setPublishing(true);
    try {
      const res = await createRideApi({
        ...publishForm,
        totalSeats: Number(publishForm.totalSeats),
        availableSeats: Number(publishForm.totalSeats),
        farePerSeat: Number(publishForm.farePerSeat),
      });
      const created = { ...res.ride, id: res.ride.legacyId ?? res.ride._id };
      setRides((prev) => [created, ...prev]);
      setPublishOpen(false);
      setPublishForm({
        vehicle: '',
        vehicleNumber: '',
        from: '',
        to: '',
        date: '',
        time: '',
        totalSeats: '3',
        farePerSeat: '',
        pooling: true,
        route: 'Inter-Campus',
      });
      setToast({ message: 'Ride published to EliteRide!', type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Failed to publish ride.', type: 'error' });
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteOwnRide = async (ride) => {
    try {
      await deleteRideApi(ride._id || ride.id);
      setRides((prev) => prev.filter((r) => (r._id || r.id) !== (ride._id || ride.id)));
      setToast({ message: 'Ride listing removed.', type: 'success' });
    } catch (err) {
      setToast({ message: err.message || 'Could not remove ride.', type: 'error' });
    }
  };

  // ── Handlers ──────────────────────────────────────────────────────────────

  // Step 1 → 2 (SEARCHING transition)
  const handleFindRides = () => {
    setStep(STEP.SEARCHING);
  };

  // Searching → VEHICLE (after 2 s delay)
  useEffect(() => {
    if (step !== STEP.SEARCHING) return;
    const t = setTimeout(() => setStep(STEP.VEHICLE), 2000);
    return () => clearTimeout(t);
  }, [step]);

  // Step 2 (vehicle selected) → Step 3 (summary)
  const handleVehicleConfirm = (vehicle, sharing, calculatedFare, dist) => {
    setSelectedVehicle(vehicle);
    setSelectedSharing(sharing);
    setFare(calculatedFare);
    setDistance(dist);
    setStep(STEP.SUMMARY);
  };

  // Step 3 (summary) → Step 4 (success): persist booking record in MongoDB
  const handleConfirmBooking = async (driver) => {
    const eta = selectedVehicle.baseEta + Math.round(distance / 5);
    const bookingPayload = {
      pickupName:   pickup.name,
      destName:     destination.name,
      vehicleName:  selectedVehicle.name,
      sharingLabel: selectedSharing.label,
      fare,
      distance:     distance.toFixed(1),
      eta,
      driverName:   driver.name,
      driverAvatar: driver.avatar,
      driverRating: driver.rating,
      driverPlate:  driver.plate,
    };
    try {
      const savedBooking = await addRideBooking(bookingPayload);
      setBooking(savedBooking);
      setStep(STEP.SUCCESS);
    } catch (error) {
      console.error('Ride booking failed:', error.message);
    }
  };

  // Reset entire flow
  const handleBookAgain = () => {
    setPickup(null);
    setDestination(null);
    setSelectedVehicle(null);
    setSelectedSharing(null);
    setFare(null);
    setDistance(null);
    setBooking(null);
    setStep(STEP.LOCATION);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="ride-flow-page">
      {/* Page header */}
      <div className="page-header">
        <div className="container">
          <h1>🛵 {t('ride.title')}</h1>
          <p>{t('ride.subtitle')}</p>
        </div>
      </div>

      <div className="container ride-flow-body">
        {/* SOS safety banner — visible on all steps except SUCCESS */}
        {step !== STEP.SUCCESS && (
          <div className="sos-banner" style={{ marginBottom: '24px' }}>
            <div className="sos-info">
              <span>🛡️</span>
              <div>
                <strong>Safety First!</strong>
                <span> All drivers are student-verified. Emergency?</span>
              </div>
            </div>
            <SOSButton onClick={() => setIsEmergencyOpen(true)} />
          </div>
        )}

        {/* Step progress bar — hidden during SEARCHING and SUCCESS */}
        {step !== STEP.SEARCHING && step !== STEP.SUCCESS && (
          <StepBar currentStep={step} />
        )}

        {/* ── Step screens ── */}
        {step === STEP.LOCATION && (
          <LocationPicker
            pickup={pickup}
            destination={destination}
            onPickupChange={setPickup}
            onDestChange={setDestination}
            onConfirm={handleFindRides}
          />
        )}

        {step === STEP.SEARCHING && <SearchingScreen />}

        {step === STEP.VEHICLE && (
          <RideTypeSelector
            pickup={pickup}
            destination={destination}
            onConfirm={handleVehicleConfirm}
            onBack={() => setStep(STEP.LOCATION)}
          />
        )}

        {step === STEP.SUMMARY && (
          <RideSummary
            pickup={pickup}
            destination={destination}
            vehicle={selectedVehicle}
            sharing={selectedSharing}
            fare={fare}
            distance={distance}
            onConfirm={handleConfirmBooking}
            onBack={() => setStep(STEP.VEHICLE)}
          />
        )}

        {step === STEP.SUCCESS && booking && (
          <SuccessScreen booking={booking} onBookAgain={handleBookAgain} />
        )}

        {/* ── Live Published Campus Rides (MongoDB) ── */}
        <section style={{ marginTop: '42px' }}>
          <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
            <div>
              <h2 style={{ margin: 0 }}>🚗 Published Campus Rides</h2>
              <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Browse student-shared rides from MongoDB or publish seats on your own trip
              </p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setPublishOpen(true)}>
              + Publish a Ride
            </button>
          </div>

          <div className="card" style={{ padding: '16px', marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input
              type="search"
              className="input-field"
              style={{ flex: '1 1 200px' }}
              placeholder="Search pickup, destination, or driver..."
              value={rideSearch}
              onChange={(e) => setRideSearch(e.target.value)}
            />
            <input
              type="text"
              className="input-field"
              style={{ width: '130px' }}
              placeholder="Date"
              aria-label="Filter by date"
              value={rideDate}
              onChange={(e) => setRideDate(e.target.value)}
            />
            <input
              type="text"
              className="input-field"
              style={{ width: '120px' }}
              placeholder="Time"
              aria-label="Filter by time"
              value={rideTime}
              onChange={(e) => setRideTime(e.target.value)}
            />
            <input
              type="number"
              min="0"
              className="input-field"
              style={{ width: '115px' }}
              placeholder="Max ₹"
              aria-label="Filter by max fare"
              value={maxFare}
              onChange={(e) => setMaxFare(e.target.value)}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
              />
              Seats available
            </label>
          </div>

          {ridesLoading ? (
            <LoadingSpinner message="Loading campus rides..." />
          ) : ridesError ? (
            <div className="empty-state"><p>{ridesError}</p></div>
          ) : rides.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">🛵</span>
              <h3>No matching rides found</h3>
              <p>Try clearing filters or publish your own ride.</p>
            </div>
          ) : (
            <div className="grid-3">
              {rides.map((r) => (
                <div key={r._id || r.id}>
                  <RideCard ride={r} />
                  {user?.id && r.driverUser && String(r.driverUser) === String(user.id) && (
                    <div style={{ marginTop: '6px', textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleDeleteOwnRide(r)}
                      >
                        Remove My Ride
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <Modal
        isOpen={publishOpen}
        onClose={() => setPublishOpen(false)}
        title="🚗 Publish a Campus Ride"
      >
        <form onSubmit={handlePublishRide} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="admin-two-col" style={{ gap: '10px' }}>
            <div className="input-group">
              <label>From</label>
              <input className="input-field" value={publishForm.from} onChange={(e) => setPublishForm({ ...publishForm, from: e.target.value })} required />
            </div>
            <div className="input-group">
              <label>To</label>
              <input className="input-field" value={publishForm.to} onChange={(e) => setPublishForm({ ...publishForm, to: e.target.value })} required />
            </div>
          </div>
          <div className="admin-two-col" style={{ gap: '10px' }}>
            <div className="input-group">
              <label>Vehicle</label>
              <input className="input-field" value={publishForm.vehicle} onChange={(e) => setPublishForm({ ...publishForm, vehicle: e.target.value })} required />
            </div>
            <div className="input-group">
              <label>Vehicle Number</label>
              <input className="input-field" value={publishForm.vehicleNumber} onChange={(e) => setPublishForm({ ...publishForm, vehicleNumber: e.target.value })} required />
            </div>
          </div>
          <div className="admin-two-col" style={{ gap: '10px' }}>
            <div className="input-group">
              <label>Date</label>
              <input className="input-field" placeholder="Today / 2026-12-20" value={publishForm.date} onChange={(e) => setPublishForm({ ...publishForm, date: e.target.value })} required />
            </div>
            <div className="input-group">
              <label>Time</label>
              <input className="input-field" placeholder="09:00 AM" value={publishForm.time} onChange={(e) => setPublishForm({ ...publishForm, time: e.target.value })} required />
            </div>
          </div>
          <div className="admin-two-col" style={{ gap: '10px' }}>
            <div className="input-group">
              <label>Available Seats</label>
              <input type="number" min="1" max="8" className="input-field" value={publishForm.totalSeats} onChange={(e) => setPublishForm({ ...publishForm, totalSeats: e.target.value })} required />
            </div>
            <div className="input-group">
              <label>Fare per Seat (₹)</label>
              <input type="number" min="0" className="input-field" value={publishForm.farePerSeat} onChange={(e) => setPublishForm({ ...publishForm, farePerSeat: e.target.value })} required />
            </div>
          </div>
          <div className="rate-modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setPublishOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={publishing}>
              {publishing ? 'Publishing...' : 'Publish Ride'}
            </button>
          </div>
        </form>
      </Modal>

      <EmergencyModal 
        isOpen={isEmergencyOpen} 
        onClose={() => setIsEmergencyOpen(false)} 
      />

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
