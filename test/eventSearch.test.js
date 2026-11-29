import test from "node:test";
import assert from "node:assert/strict";
import { filterEvents, sortEvents, searchEvents } from "../src/domain/eventSearch.js";

const events = [
  { id: "e1", title: "Lagos Tech Meetup", city: "Lagos", venue: "Civic Centre",
    date: "2026-12-05T17:00:00.000Z", tiers: [{ priceCents: 500, seatsLeft: 4 }] },
  { id: "e2", title: "Abuja Jazz Night", city: "Abuja", venue: "Arts Hall",
    date: "2026-12-04T19:00:00.000Z", tiers: [{ priceCents: 300, seatsLeft: 2 }] },
  { id: "e3", title: "Lagos Food Fair", city: "Lagos", venue: "Park",
    date: "2026-12-05T10:00:00.000Z", tiers: [] },
  { id: "e4", title: "Lagos Startup Forum", city: "Lagos", venue: "Tech Hub",
    date: "2026-12-06T10:00:00.000Z", tiers: [{ priceCents: 900, seatsLeft: 0 }] }
];

test("S05: text search is case-insensitive across title and venue", () => {
  assert.deepEqual(filterEvents(events, { q: "JAZZ" }).map(e => e.id), ["e2"]);
  assert.deepEqual(filterEvents(events, { q: "cIvIc" }).map(e => e.id), ["e1"]);
});

test("S05: city filter is case-insensitive and exact", () => {
  assert.deepEqual(filterEvents(events, { city: "lagos" }).map(e => e.id), ["e1", "e3", "e4"]);
});

test("S05: max price uses cheapest tier and excludes events without tiers", () => {
  assert.deepEqual(sortEvents(filterEvents(events, { maxPriceCents: 500 }), "price").map(e => e.id),
    ["e2", "e1"]);
});

test("S05: date sorting orders earlier dates first and title breaks same-day ties", () => {
  const sameDay = [
    { id: "b", title: "Zulu", date: "2026-12-05T09:00:00Z", tiers: [] },
    { id: "a", title: "Alpha", date: "2026-12-05T17:00:00Z", tiers: [] }
  ];
  assert.deepEqual(sortEvents(sameDay, "date").map(e => e.title), ["Alpha", "Zulu"]);
});

test("S05: date-only upper bound includes events throughout that day", () => {
  assert.deepEqual(filterEvents(events, { to: "2026-12-05" }).map(e => e.id), ["e1", "e2", "e3"]);
});

test("S05: validates bad dates, fractional prices and unknown sort option", () => {
  assert.throws(() => filterEvents(events, { from: "not-a-date" }), e => e.code === "VALIDATION");
  assert.throws(() => filterEvents(events, { maxPriceCents: 1.2 }), e => e.code === "VALIDATION");
  assert.throws(() => sortEvents(events, "random"), e => e.code === "VALIDATION");
});

test("S05: availability sort puts most seats left first and uses title/id ties", () => {
  assert.deepEqual(sortEvents(events, "availability").map(e => e.id), ["e1", "e2", "e3", "e4"]);
});

test("S05: search filters then sorts", () => {
  assert.deepEqual(searchEvents(events, { city: "lagos" }, "date").map(e => e.id),
    ["e3", "e1", "e4"]);
});

test("S05: filtering and sorting never mutate the original list", () => {
  const before = structuredClone(events);
  filterEvents(events, { city: "lagos" });
  sortEvents(events, "date");
  assert.deepEqual(events, before);
});

test("empty list is supported", () => {
  assert.deepEqual(filterEvents([], { q: "anything" }), []);
  assert.deepEqual(sortEvents([], "date"), []);
});
