// Test harness only. Playwright enables focus emulation on its OWN CDP session;
// disabling it through an additional CDP session does not remove that override.
// Transform the one automation call in memory, without changing dependencies.
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),Module=require('node:module');
const original=Module._extensions['.js'];let patched=false;
Module._extensions['.js']=function(module,filename){
 if(filename.endsWith('/server/chromium/crPage.js')){
  const source=fs.readFileSync(filename,'utf8'),anchor='this._client.send("Emulation.setFocusEmulationEnabled", { enabled: true })';
  if(source.split(anchor).length!==2)throw Error('Playwright native-focus patch anchor mismatch');
  patched=true;module._compile(source.replace(anchor,'this._client.send("Emulation.setFocusEmulationEnabled", { enabled: false })'),filename);
 }else original(module,filename);
};
process.argv[2]='background';process.env.CANOPY_HEADED='1';process.env.CANOPY_NATIVE_FOCUS='1';
try{await import('./capture-fixed-browser-probe.mjs');if(!patched)throw Error('Native focus override was not applied');}
finally{Module._extensions['.js']=original;}
