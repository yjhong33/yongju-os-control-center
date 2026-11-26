// Static half of the design audit (2026-11-26): every rule that turns on scroll snapping must also set scroll-padding, or a
// padded row snaps its first item onto the scroller's edge (the 받은편지함 chip flush with the screen).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
const walk=d=>readdirSync(d).flatMap(n=>{const p=join(d,n);return statSync(p).isDirectory()?walk(p):p.endsWith('.css')?[p]:[];});
test('scroll-snap rows also set scroll-padding', () => {
  const css=walk('app').map(f=>[f,readFileSync(f,'utf8').replace(/\/\*[\s\S]*?\*\//g,'')]);
  const padded=new Set();
  for(const [,s] of css)for(const m of s.matchAll(/([^{}]+)\{([^{}]*)\}/g))if(/scroll-padding/.test(m[2]))for(const sel of m[1].split(','))padded.add(sel.trim());
  const missing=[];
  for(const [f,s] of css)for(const m of s.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
    if(!/scroll-snap-type:\s*(x|both|inline)/.test(m[2])||/scroll-padding/.test(m[2]))continue;
    const sels=m[1].split(',').map(x=>x.trim()).filter(Boolean);
    if(!sels.some(sel=>padded.has(sel)))missing.push(`${f}: ${m[1].trim().slice(0,90)}`);
  }
  assert.deepEqual(missing,[],'scroll-snap without scroll-padding:\n'+missing.join('\n'));
});
