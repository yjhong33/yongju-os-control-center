import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeWeather } from '../lib/integrations/weather.mjs';
test('Home weather preserves real zero values, precipitation types, stale and missing states in Korean',()=>{
 const location={label:'현재 위치'},data={temperature:0,feelsLike:-2,precipitation:0,weatherCode:0,basisAt:'2026-11-24T00:00:00Z'};
 const current=summarizeWeather({state:'current',location,data});
 assert.equal(current.text,'현재 위치 0° · 맑음');assert.match(current.detail,/체감 -2° · 강수 0 mm/);
 assert.match(summarizeWeather({state:'stale',location,data:{...data,weatherCode:73}}).detail,/이전 정보/);
 assert.match(summarizeWeather({state:'current',location,data:{...data,weatherCode:61}}).text,/비$/);
 assert.equal(summarizeWeather({state:'unavailable',location,code:'timeout'}).code,null);
 assert.match(summarizeWeather({state:'unavailable',location,code:'timeout'}).text,/확인 불가/);
 assert.equal(summarizeWeather(null).text,'날씨 꺼짐');
});
