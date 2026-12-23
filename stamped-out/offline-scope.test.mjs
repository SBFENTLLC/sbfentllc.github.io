import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const html=read('index.html'),worker=read('sw.js'),boot=read('boot-recovered.mjs');

test('offline shell dependencies live inside the game worker scope',()=>{
  for(const asset of ['arcade-screen-lock.css','arcade-screen-lock.mjs','assets/stamped-out-preview.webp']){
    assert(existsSync(new URL(asset,import.meta.url)),asset+' exists in game scope');
    assert(html.includes(asset),asset+' is referenced by the game page');
    assert(worker.includes('"'+asset+'"'),asset+' is precached by game worker');
    const resolved=new URL(asset,'https://sbfent.com/stamped-out/');
    assert(resolved.pathname.startsWith('/stamped-out/'),asset+' stays within worker scope');
  }
  assert(!html.includes('../arcade-screen-lock.'),'screen lock is not loaded outside the app scope');
  assert(!html.includes('../game-previews/stamped-out.webp'),'preview is not loaded outside the app scope');
});

test('offline shell worker and boot agree on release version',()=>{
  const match=worker.match(/const VERSION=(\d+)/);
  assert(match,'worker has a version');
  const version=Number(match[1]);
  assert.equal(version,38);
  assert(boot.includes('version(prior)==='+version),'boot recognizes current worker');
  assert(boot.includes('version(navigator.serviceWorker.controller)!=='+version),'boot waits for current worker');
  assert(worker.includes('offline-shell-v'+version),'worker has a new cache name');
});
