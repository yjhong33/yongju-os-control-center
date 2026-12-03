// Weather-first, time-specific copy. Each locale is independently authored.
export const slotOf = hour => hour < 5 ? 'dawn' : hour < 11 ? 'morning' : hour < 14 ? 'lunch' : hour < 17 ? 'afternoon' : hour < 21 ? 'evening' : 'night';
const PREFIXES = {
 en: {
  clear: ["Clear skies before dawn", "Clear skies this morning", "Clear skies at midday", "Clear skies this afternoon", "Clear skies this evening", "Clear skies tonight"],
  cloud: ["Cloudy skies before dawn", "Cloudy skies this morning", "Cloudy skies at midday", "Cloudy skies this afternoon", "Cloudy skies this evening", "Cloudy skies tonight"],
  rain: ["Rain before dawn", "Rain this morning", "Rain at midday", "Rain this afternoon", "Rain this evening", "Rain tonight"],
  snow: ["Snow before dawn", "Snow this morning", "Snow at midday", "Snow this afternoon", "Snow this evening", "Snow tonight"],
  fog: ["Fog before dawn", "Fog this morning", "Fog at midday", "Fog this afternoon", "Fog this evening", "Fog tonight"],
  storm: ["Thunderstorms before dawn", "Thunderstorms this morning", "Thunderstorms at midday", "Thunderstorms this afternoon", "Thunderstorms this evening", "Thunderstorms tonight"],
  none: ["Before dawn", "A new morning", "Time for lunch", "Into the afternoon", "As evening settles in", "Time to wind down"],
 },
 ko: {
  clear: ["맑은 새벽이에요", "맑은 아침이에요", "맑은 한낮이에요", "맑은 오후예요", "맑은 저녁이에요", "맑은 밤이에요"],
  cloud: ["구름 낀 새벽이에요", "구름 낀 아침이에요", "구름 낀 한낮이에요", "구름 낀 오후예요", "구름 낀 저녁이에요", "구름 낀 밤이에요"],
  rain: ["비 오는 새벽이에요", "비 오는 아침이에요", "비 오는 한낮이에요", "비 오는 오후예요", "비 오는 저녁이에요", "비 오는 밤이에요"],
  snow: ["눈 오는 새벽이에요", "눈 오는 아침이에요", "눈 오는 한낮이에요", "눈 오는 오후예요", "눈 오는 저녁이에요", "눈 오는 밤이에요"],
  fog: ["안개 낀 새벽이에요", "안개 낀 아침이에요", "안개 낀 한낮이에요", "안개 낀 오후예요", "안개 낀 저녁이에요", "안개 낀 밤이에요"],
  storm: ["천둥 치는 새벽이에요", "천둥 치는 아침이에요", "천둥 치는 한낮이에요", "천둥 치는 오후예요", "천둥 치는 저녁이에요", "천둥 치는 밤이에요"],
  none: ["아직 이른 새벽이에요", "새로운 아침이에요", "어느새 점심시간이에요", "하루가 깊어가는 오후예요", "하루를 정리할 저녁이에요", "이제 쉬어갈 밤이에요"],
 },
};
const ENDINGS = {
 en: {
  dawn: ["Let the rest wait while you get some sleep.", "Stay warm and give yourself time to rest.", "There is still room for a little more sleep.", "Set your thoughts down and breathe slowly.", "A fresh start can wait until you have rested.", "Close your eyes and let your mind rest too."],
  morning: ["Ease into today with something warm to drink.", "Take your time finding your own pace today.", "Make room for breakfast and a gentle start.", "Choose one small thing to begin your day.", "Give yourself a little time to wake up.", "Start softly, with something to look forward to."],
  lunch: ["Pause for a good meal and a little breathing room.", "Take a lunch break that leaves room for you.", "Give yourself credit for the morning so far.", "A quiet pause can make room for the afternoon.", "Have some water and take a moment to reset.", "Check in with yourself before carrying on."],
  afternoon: ["Take a little break before the next small step.", "Have some water and give yourself a breather.", "If you feel tired, let your shoulders relax.", "Carry on at a pace that feels right for you.", "One small step is a fine way to begin again.", "Leave yourself some breathing room as you go."],
  evening: ["Give yourself a gentle end to the day.", "Let the pace of your day slow down a little.", "Make time for a warm meal and a quiet moment.", "Let the time ahead belong a little more to you.", "Remember what you managed, then take a rest.", "Even your small efforts deserve a little care."],
  night: ["Leave the unfinished things and rest comfortably.", "Take today’s small efforts with you into rest.", "Give your mind a quiet night before tomorrow.", "Breathe slowly and let the day come to a close.", "Let a little kindness be the end of your day.", "You can set the remaining worries down for now."],
 },
 ko: {
  dawn: ["남은 생각은 내려놓고 편안히 쉬어요", "따뜻한 이불 속에서 잠시 쉬어가요", "아직 이른 시간이니 몸부터 챙겨요", "조용히 숨 고르며 쉬어도 괜찮아요", "오늘의 시작은 충분히 쉰 다음에요", "잠시 눈을 감고 마음도 쉬게 해줘요"],
  morning: ["따뜻한 한 잔과 천천히 시작해요", "서두르지 말고 내 속도로 시작해요", "가벼운 아침 챙기며 하루를 열어요", "오늘 할 일 하나만 가볍게 골라봐요", "몸과 마음을 깨우며 하루를 열어요", "작은 기대 하나 품고 시작해볼까요"],
  lunch: ["바쁜 중에도 든든한 한 끼 챙겨요", "점심 먹으며 마음도 잠시 쉬어가요", "오전의 수고를 다독이며 쉬어가요", "남은 하루를 위해 잠시 숨 돌려요", "물 한 잔 마시며 여유를 찾아봐요", "오늘의 속도를 잠시 돌아볼까요"],
  afternoon: ["잠깐 쉬었다가 하나씩 이어가요", "물 한 잔과 함께 잠시 숨 돌려요", "조금 지쳤다면 어깨부터 풀어봐요", "남은 일은 내 속도로 이어가봐요", "작은 실천 하나로 다시 이어가요", "마음에 여유를 남기며 이어가요"],
  evening: ["오늘 애쓴 나에게 편안한 쉼을 줘요", "하루의 속도를 천천히 낮춰봐요", "따뜻한 한 끼와 하루를 마무리해요", "남은 시간은 나를 위해 써볼까요", "해낸 일들을 떠올리며 쉬어가요", "작은 수고도 다정하게 챙겨줘요"],
  night: ["못다 한 일은 내려놓고 편히 쉬어요", "오늘의 수고를 안고 편히 잠들어요", "내일의 나를 위해 마음도 쉬게 해요", "조용히 숨 고르며 하루를 닫아요", "애쓴 마음에 다정한 쉼을 남겨요", "남은 걱정은 잠시 내려놓아도 돼요"],
 },
};
export const WEATHER_GREETINGS = Object.fromEntries(['en','ko'].map(locale=>[locale,
 Object.fromEntries(Object.entries(PREFIXES[locale]).map(([sky,prefix])=>[sky,
  Object.fromEntries(Object.entries(ENDINGS[locale]).map(([slot,lines],i)=>[slot,lines.map(line=>`${prefix[i]}. ${line}`)]))
 ]))
]));
// Flat slot pools stay available to layout audits and other existing consumers.
export const GREETINGS = Object.fromEntries(Object.entries(WEATHER_GREETINGS).map(([locale,skies])=>[locale,{any:[],...Object.fromEntries(Object.keys(skies.none).map(slot=>[slot,Object.values(skies).flatMap(sky=>sky[slot])]))}]));
const hash = value => { let result=0;for(const char of value)result=(result*31+char.charCodeAt(0))>>>0;return result; };
/** Stable within a weather/time slot; missing weather never invents sky conditions. @returns {[string,string]} */
export function greetingFor(hour,day,sky='none') {
 const slot=slotOf(hour),kind=Object.hasOwn(WEATHER_GREETINGS.en,sky)?sky:'none';
 return ['en','ko'].map(locale=>{const pool=WEATHER_GREETINGS[locale][kind][slot];return pool[hash(`${locale}:${day}:${slot}`)%pool.length];});
}
