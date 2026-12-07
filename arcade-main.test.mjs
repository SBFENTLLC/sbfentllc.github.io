import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = path => fs.readFileSync(new URL('./' + path, import.meta.url), 'utf8');
const arcade = 'https://arcade.sbfent.com/';
test('home Arcade entry and navigation share the published destination', () => {
  const home = read('index.html');
  assert.equal(home.split('href="' + arcade + '"').length - 1, 3);
  assert.match(home, /aria-controls="home-links"/);
  assert.match(home, /rel="manifest" href="\/manifest\.webmanifest"/);
});
test('game return links lead directly to Arcade, legacy entrance still links there', () => {
  assert.ok(read('games.html').includes('href="' + arcade + '"'));
  for (const file of ['street-crown/index.html','stamped-out/index.html','hoops/index.html']) {
    assert.ok(read(file).includes('href="' + arcade + '"'), file);
    assert.ok(!read(file).includes('href="../games.html"'), file);
    assert.ok(!read(file).includes('href="https://sbfent.com/games.html"'), file);
  }
});
test('SBFENT Home Screen manifest uses an actual local icon', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) assert.ok(fs.existsSync(new URL('.' + icon.src, import.meta.url)), icon.src);
});
test('game launch identities remain separate', () => {
  const detective = JSON.parse(read('detective-flex.webmanifest'));
  assert.equal(detective.scope, detective.start_url);
  assert.match(read('hoops/index.html'), /apple-mobile-web-app-title" content="SBFENT Hoops"/);
  for (const folder of ['street-crown','stamped-out','hoops']) {
    const manifest = JSON.parse(read(folder + '/manifest.webmanifest'));
    assert.equal(manifest.display, 'standalone');
    assert.ok(manifest.start_url.startsWith('./'));
  }
});
