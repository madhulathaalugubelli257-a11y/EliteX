/**
 * EliteBot Intent Engine (Node.js)
 *
 * Rule-based intent matcher covering EliteX's real platform features:
 * 1. Food ordering (EliteEats)
 * 2. Ride booking (EliteRide)
 * 3. Grocery shopping (EliteMart)
 * 4. My Orders & cancellation
 * 5. Delivery fee
 * 6. Become a driver / publish a ride
 * 7. General EliteX information (navigation, profile, SOS, greetings)
 * 8. Fallback for unknown queries
 */

const DEFAULT_FOLLOW_UPS = ['🍔 Order Food', '🚗 Book Ride', '🛒 Grocery Help', '📦 My Orders'];

const INTENT_RULES = [
  {
    intent: 'greeting',
    phrases: ['good morning', 'good evening', 'good afternoon', 'how are you'],
    keywords: ['hello', 'hi', 'hey', 'hii', 'helo', 'greetings', 'morning', 'evening', 'afternoon'],
    reply:
      "👋 Hey there! I'm **EliteBot**, your EliteX campus assistant.\n\nI can help you with:\n• 🍔 Food ordering on **EliteEats**\n• 🚗 Campus rides on **EliteRide**\n• 🛒 Groceries on **EliteMart**\n• 📦 Tracking your orders in **My Orders**\n\nWhat can I help you with today?",
    followUps: ['🍔 Order Food', '🚗 Book Ride', '🛒 Grocery Help', '📦 My Orders'],
  },
  {
    intent: 'become_driver',
    phrases: ['become driver', 'become a driver', 'publish ride', 'publish a ride', 'offer ride', 'share my ride'],
    keywords: ['driver', 'publish', 'carpool', 'host'],
    reply:
      '🧑‍✈️ **Publishing a Ride on EliteRide:**\n\nOpen the **EliteRide** page, scroll to **Published Campus Rides**, and click **+ Publish a Ride**. Enter your route (from/to), vehicle details, date, time, available seats, and fare per seat so other students can book seats on your trip!',
    followUps: ['🚗 Book Ride', '💰 Delivery Fee', '📦 My Orders'],
  },
  {
    intent: 'delivery_fee',
    phrases: ['delivery fee', 'delivery charge', 'delivery cost', 'how much is delivery', 'free delivery'],
    keywords: ['fee', 'charge', 'charges', 'cost', 'delivery'],
    reply:
      '💰 **EliteX Delivery Fees:**\n\n• 🍔 **EliteEats (Food):** Flat **₹15** delivery fee per order.\n• 🛒 **EliteMart (Groceries):** **₹0** delivery fee (free weekly pooled delivery).\n\nAll subtotals and delivery fees are calculated and verified on the backend at checkout.',
    followUps: ['🍔 Order Food', '🛒 Grocery Help', '📦 My Orders'],
  },
  {
    intent: 'my_orders',
    phrases: ['my orders', 'track order', 'order history', 'where is my order', 'order status', 'cancel order', 'rate order'],
    keywords: ['orders', 'order', 'track', 'tracking', 'status', 'history', 'cancel', 'rating', 'review'],
    reply:
      '📦 **Viewing & Managing Your Orders:**\n\nOpen **My Orders** from the top menu to view your food and grocery order IDs (`ELX-...`), items, totals, and live statuses (**Confirmed**, **Preparing**, **Delivered**, or **Cancelled**). You can also cancel **Confirmed** orders or submit a 1–5 star rating directly from your order card.',
    followUps: ['🍔 Order Food', '🛒 Grocery Help', '💰 Delivery Fee'],
  },
  {
    intent: 'food_ordering',
    phrases: ['order food', 'food ordering', 'campus eats', 'elite eats', 'where can i order food'],
    keywords: ['food', 'eat', 'eats', 'eliteeats', 'biryani', 'meal', 'meals', 'lunch', 'dinner', 'breakfast', 'snack', 'snacks', 'dish', 'dishes', 'restaurant', 'hungry', 'veg'],
    reply:
      '🍔 **Ordering Food on EliteEats:**\n\nOpen **EliteEats** to browse campus dishes, filter by category or Veg-only, sort by price or rating, and search by dish or restaurant name. Add items to your **Cart** and place your order with a flat ₹15 delivery fee!',
    followUps: ['💰 Delivery Fee', '📦 My Orders', '🛒 Grocery Help'],
  },
  {
    intent: 'grocery_shopping',
    phrases: ['grocery shopping', 'buy groceries', 'grocery help', 'campus mart', 'elite mart'],
    keywords: ['grocery', 'groceries', 'mart', 'elitemart', 'essentials', 'stock', 'milk', 'rice', 'fruits', 'vegetables', 'pooled'],
    reply:
      '🛒 **Shopping on EliteMart:**\n\nVisit **EliteMart** from the navbar to browse pooled grocery products, filter by category or maximum price, and sort by price or bulk savings. Add in-stock items to your **Cart** and checkout with ₹0 delivery fee!',
    followUps: ['📦 My Orders', '🍔 Order Food', '💰 Delivery Fee'],
  },
  {
    intent: 'ride_booking',
    phrases: ['book a ride', 'book ride', 'elite ride', 'campus ride', 'shared ride', 'ride booking'],
    keywords: ['ride', 'rides', 'eliteride', 'cab', 'auto', 'bike', 'seat', 'seats', 'commute', 'pickup', 'destination', 'vehicle'],
    reply:
      '🚗 **Booking a Ride on EliteRide:**\n\nOpen **EliteRide** to either use the quick step-by-step ride flow or browse **Published Campus Rides** filtered by destination, date, time, and fare. Tap **Book Now** on a ride card to pick your split option and reserve a seat!',
    followUps: ['🧑‍✈️ Become Driver', '📦 My Orders', '🍔 Order Food'],
  },
  {
    intent: 'general_info',
    phrases: ['what is elitex', 'how does elitex work', 'how to use', 'contact support', 'my profile', 'change password'],
    keywords: ['elitex', 'about', 'help', 'guide', 'navigate', 'dashboard', 'cart', 'profile', 'password', 'sos', 'emergency', 'support', 'contact', 'features', 'services'],
    reply:
      '🎓 **About EliteX:**\n\nEliteX is a campus super-app connecting students with:\n• 🍔 **EliteEats** — Campus food ordering\n• 🛒 **EliteMart** — Pooled grocery shopping\n• 🚗 **EliteRide** — Campus ride sharing & SOS request logging\n• 📦 **My Orders** — Track, cancel, and rate orders\n• 👤 **Profile** — Manage account details, password, ride bookings, and SOS logs',
    followUps: DEFAULT_FOLLOW_UPS,
  },
  {
    intent: 'thanks',
    phrases: ['thank you', 'thanks a lot', 'that helped'],
    keywords: ['thank', 'thanks', 'thx', 'ty', 'awesome', 'great', 'helpful', 'bye', 'goodbye'],
    reply:
      "😊 You're welcome! Let me know anytime if you need help navigating **EliteEats**, **EliteMart**, **EliteRide**, or **My Orders**.",
    followUps: DEFAULT_FOLLOW_UPS,
  },
];

/**
 * Normalize text into alphanumeric lowercase tokens for reliable keyword matching.
 */
const tokenize = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

/**
 * Detect intent for a student query and return { intent, reply, followUps }.
 */
const generateBotReply = (rawMessage) => {
  const cleaned = String(rawMessage || '').trim().toLowerCase();
  const tokens = tokenize(cleaned);

  let bestRule = null;
  let bestScore = 0;

  for (const rule of INTENT_RULES) {
    let score = 0;

    for (const phrase of rule.phrases) {
      if (cleaned.includes(phrase)) {
        score += 4;
      }
    }

    for (const kw of rule.keywords) {
      if (tokens.includes(kw)) {
        score += 2;
      } else if (cleaned.includes(kw) && kw.length >= 4) {
        score += 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  if (bestRule && bestScore > 0) {
    return {
      intent: bestRule.intent,
      reply: bestRule.reply,
      followUps: bestRule.followUps,
    };
  }

  return {
    intent: 'fallback',
    reply:
      "🤔 I didn't quite catch that! I can help you with:\n\n• 🍔 **Order Food** (EliteEats)\n• 🚗 **Book Ride** or **Become Driver** (EliteRide)\n• 🛒 **Grocery Help** (EliteMart)\n• 📦 **My Orders** & **Delivery Fee**\n\nTry clicking a quick action below or rephrasing your question.",
    followUps: DEFAULT_FOLLOW_UPS,
  };
};

module.exports = {
  generateBotReply,
  DEFAULT_FOLLOW_UPS,
};
