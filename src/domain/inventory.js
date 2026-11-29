import { DomainError } from './errors.js';
import { newId, newReference } from './ids.js';
import { Queue } from './waitlistQueue.js';

const MAX_PER_BOOKING = 10;

export function createStore() {
  return {
    events: new Map(),                // eventId -> event
    tiers: new Map(),                 // tierId -> tier
    bookings: new Map(),              // bookingId -> booking
    bookingsByReference: new Map(),   // reference -> booking (O(1) lookup)
    waitlists: new Map(),             // tierId -> Queue
  };
}

// ---------- validation helpers ----------

function requireText(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new DomainError('VALIDATION', `${field} must be a non-empty text`);
  }
  return value.trim();
}

function requireWholeNumber(value, field, min) {
  if (!Number.isSafeInteger(value) || value < min) {
    throw new DomainError('VALIDATION', `${field} must be a whole number of at least ${min}`);
  }
  return value;
}

function requireQuantity(quantity) {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_PER_BOOKING) {
    throw new DomainError('VALIDATION', `quantity must be a whole number from 1 to ${MAX_PER_BOOKING}`);
  }
  return quantity;
}

function getTier(store, tierId) {
  const tier = store.tiers.get(tierId);
  if (!tier) throw new DomainError('NOT_FOUND', `Ticket tier not found: ${tierId}`);
  return tier;
}

// ---------- events and tiers ----------

// createEvent(store, { title, city, venue, startsAt, organizerId })
export function createEvent(store, { title, city, venue, startsAt, organizerId } = {}) {
  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) {
    throw new DomainError('VALIDATION', 'startsAt must be a valid date');
  }
  const event = {
    id: newId(),
    title: requireText(title, 'title'),
    city: requireText(city, 'city'),
    venue: requireText(venue, 'venue'),
    startsAt: date.toISOString(),
    organizerId: requireText(organizerId, 'organizerId'),
    tierIds: [],
  };
  store.events.set(event.id, event);
  return event;
}

// addTier(store, eventId, { name, priceCents, capacity })
// priceCents is whole cents (or kobo). Never a decimal.
export function addTier(store, eventId, { name, priceCents, capacity } = {}) {
  const event = store.events.get(eventId);
  if (!event) throw new DomainError('NOT_FOUND', `Event not found: ${eventId}`);
  const tier = {
    id: newId(),
    eventId,
    name: requireText(name, 'tier name'),
    priceCents: requireWholeNumber(priceCents, 'priceCents', 0),
    capacity: requireWholeNumber(capacity, 'capacity', 1),
    sold: 0,
  };
  store.tiers.set(tier.id, tier);
  event.tierIds.push(tier.id);
  return tier;
}

// seatsLeft(tier): takes the tier object itself.
export function seatsLeft(tier) {
  return tier.capacity - tier.sold;
}

// ---------- bookings ----------

// bookTickets(store, tierId, userId, quantity)
export function bookTickets(store, tierId, userId, quantity) {
  // Validate everything first, so a failed booking changes nothing.
  const who = requireText(userId, 'userId');
  requireQuantity(quantity);
  const tier = getTier(store, tierId);

  const left = seatsLeft(tier);
  if (quantity > left) {
    throw new DomainError('SOLD_OUT', `Only ${left} ticket(s) left in ${tier.name}`);
  }

  const booking = {
    id: newId(),
    reference: newReference(),
    userId: who,
    tierId,
    quantity,
    amountCents: tier.priceCents * quantity,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  // Only now do we change anything.
  tier.sold += quantity;
  store.bookings.set(booking.id, booking);
  store.bookingsByReference.set(booking.reference, booking);
  return booking;
}

// findBookingByReference(store, reference): O(1) with a Map.
export function findBookingByReference(store, reference) {
  const booking = store.bookingsByReference.get(reference);
  if (!booking) throw new DomainError('NOT_FOUND', `No booking with reference ${reference}`);
  return booking;
}

// cancelBooking(store, reference): cancels by reference code.
export function cancelBooking(store, reference) {
  const booking = findBookingByReference(store, reference);
  if (booking.status === 'cancelled') {
    throw new DomainError('ALREADY_CANCELLED', `Booking ${booking.reference} is already cancelled`);
  }
  booking.status = 'cancelled';
  getTier(store, booking.tierId).sold -= booking.quantity; // release the seats
  return booking;
}

// ---------- waitlist ----------

// joinWaitlist(store, tierId, userId, quantity)
export function joinWaitlist(store, tierId, userId, quantity) {
  const who = requireText(userId, 'userId');
  requireQuantity(quantity);
  const tier = getTier(store, tierId);

  // Waiting only makes sense when the seats are not there.
  if (quantity <= seatsLeft(tier)) {
    throw new DomainError('VALIDATION', 'Seats are available. Book them instead of joining the waitlist');
  }

  let queue = store.waitlists.get(tierId);
  if (!queue) {
    queue = new Queue();
    store.waitlists.set(tierId, queue);
  }
  queue.enqueue({ userId: who, quantity });
  return { position: queue.size, userId: who, quantity };
}

// offerNextOnWaitlist(store, tierId)
// Takes the person at the front of the line if their seats now fit.
// Returns { userId, quantity }, or null if nobody can be offered yet.
// The line is strict first-in-first-out: we never skip the front person.
export function offerNextOnWaitlist(store, tierId) {
  const tier = getTier(store, tierId);
  const queue = store.waitlists.get(tierId);
  const next = queue?.peek();
  if (!next || next.quantity > seatsLeft(tier)) return null;
  return queue.dequeue();
}
