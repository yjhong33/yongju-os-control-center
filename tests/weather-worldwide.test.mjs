import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {fetchWeather} from '../lib/weather/api.mjs';
// Isolate the local Korean name lookup: overseas positions intentionally use the generic label.
const source=readFileSync(new URL('../app/components/v2/weather/current-location.ts',import.meta.url),'utf8').replace('import { placeName } from "./place-name";', 'const placeName = async () => null;');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {saveCurrentLocation,followLocation}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
function device(t,permission='granted'){
 const store=new Map([['yj-weather-follow','1']]);let fixes=0;const writes=[];
 t.mock.getter(globalThis,'navigator',()=>({permissions:{query:async()=>({state:permission})},geolocation:{getCurrentPosition(ok,_,options){assert.equal(options.maximumAge,0);fixes++;ok({coords:{latitude:7.8804,longitude:98.3923}});}}}));
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});
 t.after(()=>delete globalThis.localStorage);
 t.mock.method(globalThis,'fetch',async(_,options)=>{if(options.method==='PUT'){const body=JSON.parse(options.body);writes.push(body);return Response.json({location:{...body,version:5}});}return Response.json({location:{label:'서울',latitude:37.5,longitude:127,version:4}});});
 return {store,writes,get fixes(){return fixes;}};
}
test('explicit current location saves overseas GPS and enables following',async t=>{
 const d=device(t);assert.equal((await saveCurrentLocation()).result,'saved');
 assert.equal(d.writes[0].latitude,7.88);assert.equal(d.writes[0].longitude,98.39);assert.equal(d.writes[0].expectedVersion,4);assert.equal(d.store.get('yj-weather-follow'),'1');
});
test('Home follows a move to Thailand but preserves manually selected cities',async t=>{
 const d=device(t),saved={label:'서울',latitude:37.5,longitude:127,version:4};
 assert.equal((await followLocation(saved,true)).longitude,98.39);
 d.store.set('yj-weather-follow','0');assert.equal(await followLocation(saved,true),null);assert.equal(d.fixes,1);
});
test('Home does not prompt when location permission is missing',async t=>{
 const d=device(t,'prompt');assert.equal(await followLocation({label:'현재 위치',latitude:37.5,longitude:127,version:4},true),null);assert.equal(d.fixes,0);assert.equal(d.writes.length,0);
});
test('weather provider preserves worldwide coordinates',async()=>{
 for(const [latitude,longitude] of [[7.88,98.39],[-33.87,151.21],[40.71,-74.01]]){
  const data=await fetchWeather({latitude,longitude},{fetchImpl:async url=>{assert.equal(Number(url.searchParams.get('latitude')),latitude);assert.equal(Number(url.searchParams.get('longitude')),longitude);return Response.json({current:{time:'2026-11-30T12:00',temperature_2m:29,apparent_temperature:30,precipitation:0,weather_code:1}});}});assert.equal(data.temperature,29);
 }
});
