import test from "node:test";
import assert from "node:assert/strict";
import { createStore, createEvent, addTicketTier, publishEvent, unpublishEvent, listEventSummaries, bookTickets } from "../src/domain/inventory.js";

function setupEvent() {
  const store = createStore();
  const event = createEvent(store, {
    title: "Lagos Tech Meetup", city: "Lagos", venue: "Civic Centre",
    date: "2026-12-05T17:00:00.000Z"
  });
  return { store, event };
}

test("S02: creates an event as a private draft with a new id", () => {
  const { store, event } = setupEvent();
  assert.ok(event.id);
  assert.equal(event.status, "draft");
  assert.equal(store.events.has(event.id), true);
  assert.deepEqual(listEventSummaries(store), []);
});

test("S02: rejects missing title or city and invalid dates without saving", () => {
  for (const input of [
    { title: "", city: "Lagos", venue: "Hall", date: "2026-12-05" },
    { title: "Event", city: "", venue: "Hall", date: "2026-12-05" },
    { title: "Event", city: "Lagos", venue: "Hall", date: "not-a-date" }
  ]) {
    const store = createStore();
    assert.throws(() => createEvent(store, input), error => error.code === "VALIDATION");
    assert.equal(store.events.size, 0);
  }
});

test("S03: adds a tier with zero sold and full capacity left", () => {
  const { store, event } = setupEvent();
  const tier = addTicketTier(store, event.id, { name: "General", priceCents: 500000, capacity: 100 });
  assert.equal(tier.sold, 0);
  assert.equal(tier.seatsLeft, 100);
});

test("S03: rejects fractional prices and capacities below one", () => {
  const { store, event } = setupEvent();
  assert.throws(() => addTicketTier(store, event.id, { name: "General", priceCents: 2.5, capacity: 10 }),
    error => error.code === "VALIDATION");
  assert.throws(() => addTicketTier(store, event.id, { name: "General", priceCents: 500, capacity: 0 }),
    error => error.code === "VALIDATION");
  assert.equal(store.tiers.size, 0);
});

test("S03: rejects a tier for a missing event", () => {
  const store = createStore();
  assert.throws(() => addTicketTier(store, "missing", { name: "General", priceCents: 500, capacity: 10 }),
    error => error.code === "NOT_FOUND");
});

test("S04: publishing requires at least one tier and makes event public", () => {
  const { store, event } = setupEvent();
  assert.throws(() => publishEvent(store, event.id), error => error.code === "INVALID_STATE");
  addTicketTier(store, event.id, { name: "General", priceCents: 500, capacity: 10 });
  publishEvent(store, event.id);
  assert.equal(store.events.get(event.id).status, "published");
  assert.equal(listEventSummaries(store).length, 1);
});

test("S04: unpublishing hides the event from the public list", () => {
  const { store, event } = setupEvent();
  addTicketTier(store, event.id, { name: "General", priceCents: 500, capacity: 10 });
  publishEvent(store, event.id);
  unpublishEvent(store, event.id);
  assert.equal(store.events.get(event.id).status, "draft");
  assert.equal(listEventSummaries(store).length, 0);
});

test("S04: cannot unpublish an event with an active booking", () => {
  const { store, event } = setupEvent();
  const tier = addTicketTier(store, event.id, { name: "General", priceCents: 500, capacity: 10 });
  publishEvent(store, event.id);
  bookTickets(store, event.id, tier.id, 1);
  assert.throws(() => unpublishEvent(store, event.id), error => error.code === "INVALID_STATE");
});

test("S06: booking creates a pending booking priced in whole cents and reduces seats", () => {
  const { store, event } = setupEvent();
  const tier = addTicketTier(store, event.id, { name: "General", priceCents: 500, capacity: 3 });
  publishEvent(store, event.id);
  const booking = bookTickets(store, event.id, tier.id, 2);
  assert.equal(booking.status, "pending");
  assert.equal(booking.totalPriceCents, 1000);
  assert.equal(booking.seatsLeft, 1);
});

test("S06: sold-out booking changes nothing", () => {
  const { store, event } = setupEvent();
  const tier = addTicketTier(store, event.id, { name: "General", priceCents: 500, capacity: 1 });
  publishEvent(store, event.id);
  bookTickets(store, event.id, tier.id, 1);
  assert.throws(() => bookTickets(store, event.id, tier.id, 1), error => error.code === "SOLD_OUT");
  assert.equal(store.bookings.size, 1);
  assert.equal(store.tiers.get(tier.id).sold, 1);
});

test("S06: rejects invalid booking quantities", () => {
  const { store, event } = setupEvent();
  const tier = addTicketTier(store, event.id, { name: "General", priceCents: 500, capacity: 20 });
  publishEvent(store, event.id);
  for (const quantity of [0, -1, 1.5, 11]) {
    assert.throws(() => bookTickets(store, event.id, tier.id, quantity),
      error => error.code === "VALIDATION");
  }
});
