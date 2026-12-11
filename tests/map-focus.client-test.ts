import assert from "node:assert/strict";
import { test } from "node:test";
import type { Map, Point } from "leaflet";
import { updateMapFocus } from "../lib/client/map-focus";

test("report focus refreshes the hidden map size before flying and rejects invalid targets", () => {
  let visible = false;
  let size = { x: 0, y: 0 };
  const calls: unknown[] = [];
  const map: Parameters<typeof updateMapFocus>[0] = {
    invalidateSize() {
      size = visible ? { x: 400, y: 700 } : { x: 0, y: 0 };
      return this as Map;
    },
    getSize: () => ({ ...size }) as Point,
    getZoom: () => 5,
    flyTo(target, zoom) {
      calls.push([target, zoom]);
      return this as Map;
    },
  };
  const position = { lat: -23.74, lng: -64.85 };
  assert.equal(updateMapFocus(map, position), false);
  visible = true;
  assert.equal(updateMapFocus(map, { lat: NaN, lng: position.lng }), false);
  assert.equal(updateMapFocus(map, { lat: position.lat, lng: Infinity }), false);
  assert.equal(updateMapFocus(map, position), true);
  assert.deepEqual(calls, [[[position.lat - 0.04, position.lng], 10]]);
});
