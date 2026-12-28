// node --experimental-strip-types --test src/lib/place.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { countryName, placeName } from './place.ts';

test('places as people read them', () => {
	assert.equal(placeName({ city: 'Málaga', country: 'ES' }), 'Málaga, España');
	assert.equal(placeName({ city: null, country: 'DE' }, 'en'), 'Germany');
	assert.equal(placeName({ city: null, country: null }), null);
	assert.equal(countryName('XX'), null);
	assert.equal(countryName('T1'), 'Red Tor'); // Intl throws on it
});
