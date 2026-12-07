import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Validate the boot entry actually referenced by index.html (v37), not the
// older boot-v36.mjs still covered by boot-upgrade.test.mjs.
const original=fs.readFileSync(new URL('./boot-recovered.mjs',import.meta.url),'utf8');
const gameImport="import('./game.js?release=20261030-recovered')";
assert(original.includes(gameImport),'update the mocked import when the live boot entry changes');
const source=original.replace(gameImport,'(globalThis.bootLoaded=true,Promise.resolve())');

async function boot(previousVersion,{offline=false}={}){
 const events=[];
 const prior=previousVersion===null?null:{postMessage(message,[port]){port.deliver({version:previousVersion});}};
 const active={state:'activated',postMessage(message,[port]){port.deliver({version:37});}};
 const serviceWorker={
  controller:prior,
  async register(path,options){
   events.push('register');
   assert.equal(path,'sw.js');
   assert.equal(options.updateViaCache,'none');
   if(offline)throw Error('offline');
   return {active,async update(){events.push('update');serviceWorker.controller=active;}};
  }
 };
 let stylesheet='https://arcade.sbfent.com/stamped-out/game.css?v=37',retry=false;
 const link={
  get href(){return stylesheet;},
  set href(value){events.push('style');stylesheet=value;queueMicrotask(()=>this.onload());}
 };
 const status={textContent:''},button={hidden:true,disabled:true,textContent:'',addEventListener(){retry=true;}};
 const context={
  navigator:{serviceWorker},
  document:{
   querySelectorAll(selector){assert.equal(selector,'link[rel="stylesheet"]');return [link];},
   getElementById(id){return id==='launchStatus'?status:id==='launchPlay'?button:null;}
  },
  location:{href:'https://arcade.sbfent.com/stamped-out/'},
  URL,setTimeout,clearTimeout,Promise,
  MessageChannel:class{
   constructor(){
    this.port1={close(){}};
    this.port2={deliver:data=>queueMicrotask(()=>this.port1.onmessage({data}))};
   }
  }
 };
 vm.runInNewContext(source,context);
 for(let i=0;i<12;i++)await new Promise(setImmediate);
 return {events,loaded:context.bootLoaded,stylesheet,retry,status:status.textContent};
}

test('returning v36 player activates v37 before loading the current game',async()=>{
 const result=await boot(36);
 assert.equal(result.loaded,true);
 assert.equal(result.retry,false);
 assert.deepEqual(result.events,['register','update','style']);
 assert(result.stylesheet.includes('release=20261030-recovered'));
});

test('already-current v37 player can launch offline with cached game modules',async()=>{
 const result=await boot(37,{offline:true});
 assert.equal(result.loaded,true);
 assert.equal(result.retry,false);
 assert.deepEqual(result.events,['register','style']);
});

test('first visit starts from the current modules after registration',async()=>{
 const result=await boot(null);
 assert.equal(result.loaded,true);
 assert.equal(result.retry,false);
 assert.deepEqual(result.events,['register','style']);
});

test('outdated cached worker does not silently boot when offline update fails',async()=>{
 const result=await boot(36,{offline:true});
 assert.equal(result.loaded,undefined);
 assert.equal(result.retry,true);
 assert(result.status.includes('update could not finish'));
});
