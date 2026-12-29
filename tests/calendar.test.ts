import { test } from "node:test";
import { strict as assert } from "node:assert";
import { layout, monday, type Slot } from "../app/calendar-data";
const slot = (start: string, end: string): Slot => ({
  id: start,
  title: "Workshop",
  kind: "Training",
  attendees: [],
  place: "",
  start: new Date(start).toISOString(),
  end: new Date(end).toISOString(),
});
test("an overnight event is split at local midnight and adjacent bookings reuse the lane", () => {
  const spans = slot("2027-01-03T23:00", "2027-01-04T01:00");
  const second = slot("2027-01-04T00:30", "2027-01-04T02:00");
  const third = slot("2027-01-04T02:00", "2027-01-04T03:00");
  assert.equal(monday("2027-01-03"), "2026-12-28");
  assert.equal(layout([spans], "2027-01-03")[0].to, 1440);
  assert.deepEqual(
    layout([spans, second, third], "2027-01-04").map(
      ({ from, to, lane, count }) => [from, to, lane, count],
    ),
    [
      [0, 60, 0, 2],
      [30, 120, 1, 2],
      [120, 180, 0, 1],
    ],
  );
});
