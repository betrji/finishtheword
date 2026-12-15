import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {homeScreenPlatform, isHomeScreenEntry} from '../lib/home-screen.ts';

test('install guidance targets mobile browser tabs, including desktop-mode iPad', () => {
 assert.equal(homeScreenPlatform('iPhone', 'iPhone', 5, false), 'apple');
 assert.equal(homeScreenPlatform('Macintosh Safari', 'MacIntel', 5, false), 'apple');
 assert.equal(homeScreenPlatform('Android', 'Linux armv8l', 5, false), 'android');
 assert.equal(homeScreenPlatform('Macintosh Safari', 'MacIntel', 0, false), null);
 assert.equal(homeScreenPlatform('Android', 'Linux armv8l', 5, true), null);
 assert.equal(homeScreenPlatform('iPhone', 'iPhone', 5, true), null);
});

test('invite, watch, and arena entries are not eligible for the guide', () => {
 assert.equal(isHomeScreenEntry('/', ''), true);
 assert.equal(isHomeScreenEntry('/', '?utm_source=reddit'), true);
 assert.equal(isHomeScreenEntry('/', '?room=WORD'), false);
 assert.equal(isHomeScreenEntry('/', '?watch=match'), false);
 assert.equal(isHomeScreenEntry('/arena', ''), false);
 assert.equal(isHomeScreenEntry('/daily', ''), false);
});

test('manifest launches the homepage and its icon files match their declared sizes', () => {
 const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
 assert.equal(manifest.display, 'standalone');
 assert.equal(manifest.start_url, '/');
 assert.equal(manifest.scope, '/');
 assert.deepEqual(manifest.icons.map(icon => icon.sizes), ['192x192', '512x512']);
 for (const {src, sizes} of manifest.icons) {
  const [width, height] = sizes.split('x').map(Number);
  const image = readFileSync('public' + src);
  assert.equal(image.subarray(12, 16).toString(), 'IHDR');
  assert.equal(image.readUInt32BE(16), width);
  assert.equal(image.readUInt32BE(20), height);
 }
});
