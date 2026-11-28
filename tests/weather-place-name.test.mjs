import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { placeIn } from '../app/components/v2/weather/place-name.ts';

// Home shows the city for a saved position (2026-11-28), found on the device from bundled boundaries.
const data = JSON.parse(readFileSync(new URL('../app/components/v2/weather/kr-places.json', import.meta.url), 'utf8'));

test('a position reads as its city: metropolitan cities by name, others as 시 / 군', () => {
  for (const [lat, lon, city] of [[37.498, 127.028, '서울'], [37.20, 127.07, '화성시'], [37.266, 127.0, '수원시'], [37.39, 127.11, '성남시'],
    [35.159, 129.16, '부산'], [33.507, 126.493, '제주시'], [37.49, 127.49, '양평군'], [36.64, 127.49, '청주시'], [37.41, 127.26, '경기 광주시']]) {
    assert.equal(placeIn(data, lat, lon), city, `${lat},${lon}`);
  }
});

test('outside Korea there is no city, so the generic label stays', () => {
  assert.equal(placeIn(data, 35.68, 139.69), null); // Tokyo
  assert.equal(placeIn(data, 39.03, 125.75), null); // Pyongyang
  assert.equal(placeIn(data, 36.5, 125.5), null);   // open sea
});
