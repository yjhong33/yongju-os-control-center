// One topic per headline: either the actual weather or a warm thought, never combined.
export const slotOf = hour => hour < 5 ? 'dawn' : hour < 11 ? 'morning' : hour < 14 ? 'lunch' : hour < 17 ? 'afternoon' : hour < 21 ? 'evening' : 'night';
const PREFIXES = {
 en: {
  clear: ["Clear skies before dawn", "Clear skies this morning", "Clear skies at midday", "Clear skies this afternoon", "Clear skies this evening", "Clear skies tonight"],
  cloud: ["Cloudy skies before dawn", "Cloudy skies this morning", "Cloudy skies at midday", "Cloudy skies this afternoon", "Cloudy skies this evening", "Cloudy skies tonight"],
  rain: ["Rain before dawn", "Rain this morning", "Rain at midday", "Rain this afternoon", "Rain this evening", "Rain tonight"],
  snow: ["Snow before dawn", "Snow this morning", "Snow at midday", "Snow this afternoon", "Snow this evening", "Snow tonight"],
  fog: ["Fog before dawn", "Fog this morning", "Fog at midday", "Fog this afternoon", "Fog this evening", "Fog tonight"],
  storm: ["Thunder before dawn", "Thunder this morning", "Thunder at midday", "Thunder this afternoon", "Thunder this evening", "Thunder tonight"],
 },
 ko: {
  clear: ["맑은 새벽이에요", "맑은 아침이에요", "맑은 한낮이에요", "맑은 오후예요", "맑은 저녁이에요", "맑은 밤이에요"],
  cloud: ["구름 낀 새벽이에요", "구름 낀 아침이에요", "구름 낀 한낮이에요", "구름 낀 오후예요", "구름 낀 저녁이에요", "구름 낀 밤이에요"],
  rain: ["비 오는 새벽이에요", "비 오는 아침이에요", "비 오는 한낮이에요", "비 오는 오후예요", "비 오는 저녁이에요", "비 오는 밤이에요"],
  snow: ["눈 오는 새벽이에요", "눈 오는 아침이에요", "눈 오는 한낮이에요", "눈 오는 오후예요", "눈 오는 저녁이에요", "눈 오는 밤이에요"],
  fog: ["안개 낀 새벽이에요", "안개 낀 아침이에요", "안개 낀 한낮이에요", "안개 낀 오후예요", "안개 낀 저녁이에요", "안개 낀 밤이에요"],
  storm: ["천둥 치는 새벽이에요", "천둥 치는 아침이에요", "천둥 치는 한낮이에요", "천둥 치는 오후예요", "천둥 치는 저녁이에요", "천둥 치는 밤이에요"],
 },
};
export const WARM_GREETINGS = {
 "en": {
  "dawn": [
   "Let yourself rest",
   "It can wait till morning",
   "Breathe. You can rest",
   "Leave room for sleep",
   "Rest when you can",
   "Tomorrow is a fresh page"
  ],
  "morning": [
   "Start where you are",
   "Small starts count",
   "Ease into today",
   "A fresh page is yours",
   "Make room for yourself",
   "One small step today"
  ],
  "lunch": [
   "Take a breather",
   "Make time for lunch",
   "A moment just for you",
   "Reset when you need to",
   "Give yourself a pause",
   "One thing at a time"
  ],
  "afternoon": [
   "Slow is still forward",
   "Take your time",
   "A little break may help",
   "Small steps count",
   "Room to begin again",
   "One thing at a time"
  ],
  "evening": [
   "Make room to unwind",
   "Go easy on yourself",
   "You have done enough",
   "Let the evening be yours",
   "Take care of yourself",
   "A little time for you"
  ],
  "night": [
   "Rest counts too",
   "Let today be enough",
   "Tomorrow is still there",
   "Set the day down gently",
   "Get comfortable and rest",
   "Leave room for sleep"
  ]
 },
 "ko": {
  "dawn": [
   "마음도 잠시 쉬어가요",
   "내일의 나에게 맡겨요",
   "고민은 쉬고 나서 해요",
   "쉬는 것도 소중해요",
   "편안히 쉬어도 괜찮아요",
   "애쓴 마음도 쉬게 해요"
  ],
  "morning": [
   "내 속도로 시작해요",
   "작은 시작도 소중해요",
   "오늘도 나에게 다정하게",
   "가벼운 한 걸음부터",
   "나를 위한 하루를 열어요",
   "오늘의 나를 응원해요"
  ],
  "lunch": [
   "잠시 숨 돌려도 좋아요",
   "나를 위한 한 끼도 챙겨요",
   "마음에도 쉼을 주세요",
   "바쁜 날에도 나를 챙겨요",
   "잠깐 쉬어가도 괜찮아요",
   "하나씩 해도 괜찮아요"
  ],
  "afternoon": [
   "작은 걸음도 충분해요",
   "조금 지쳤다면 쉬어가요",
   "내 속도로 가도 괜찮아요",
   "잠시 멈춰도 괜찮아요",
   "하나만 해도 충분해요",
   "다시 시작해도 괜찮아요"
  ],
  "evening": [
   "오늘도 참 수고했어요",
   "애쓴 마음을 다독여요",
   "나에게 편안한 시간을",
   "해낸 만큼도 소중해요",
   "마음은 쉬어가도 좋아요",
   "남은 시간은 나를 위해"
  ],
  "night": [
   "내일을 위한 쉼을 챙겨요",
   "오늘의 나를 안아줘요",
   "아쉬움도 잠시 내려놔요",
   "오늘은 편히 쉬어요",
   "수고한 나에게 다정하게",
   "걱정은 잠시 내려놓아요"
  ]
 }
};
const SLOTS = ['dawn','morning','lunch','afternoon','evening','night'];
export const WEATHER_GREETINGS = Object.fromEntries(['en','ko'].map(locale=>[locale,
 Object.fromEntries(Object.entries(PREFIXES[locale]).filter(([sky])=>sky!=='none').map(([sky,lines])=>[sky,Object.fromEntries(SLOTS.map((slot,i)=>[slot,[lines[i]]]))]))
]));
export const GREETINGS = Object.fromEntries(['en','ko'].map(locale=>[locale,{any:[],...Object.fromEntries(SLOTS.map(slot=>[slot,[...WARM_GREETINGS[locale][slot],...Object.values(WEATHER_GREETINGS[locale]).flatMap(sky=>sky[slot])]]))}]));
const hash = value => { let result=0;for(const char of value)result=(result*31+char.charCodeAt(0))>>>0;return result; };
/** Same category for both locales, stable for the date; actual disruptive weather takes priority. @returns {[string,string]} */
export function greetingFor(hour,day,sky='none') {
 const slot=slotOf(hour),known=Object.hasOwn(WEATHER_GREETINGS.en,sky);
 const weather=known&&(['rain','snow','storm','fog'].includes(sky)||hash(day)%2===0);
 return ['en','ko'].map(locale=>{const pool=weather?WEATHER_GREETINGS[locale][sky][slot]:WARM_GREETINGS[locale][slot];return pool[hash(`${locale}:${day}:${slot}`)%pool.length];});
}
