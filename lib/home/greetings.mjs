// Written separately for each locale: these are not sentence-by-sentence translations.
export const slotOf = hour => hour < 5 ? 'dawn' : hour < 11 ? 'morning' : hour < 14 ? 'lunch' : hour < 17 ? 'afternoon' : hour < 21 ? 'evening' : 'night';
export const GREETINGS = {
 "en": {
  "any": [
   "Good to see you here",
   "One thing at a time",
   "Small steps count",
   "You don't have to do it all",
   "Room to begin again",
   "Your pace is enough",
   "Give yourself some credit",
   "You can take a break",
   "A little goes a long way",
   "Keep it simple today",
   "No perfect day needed",
   "Quiet progress counts"
  ],
  "dawn": [
   "Rest when you can",
   "It can wait till morning",
   "Let yourself rest",
   "Breathe. You're off duty",
   "Leave room for sleep",
   "Tomorrow is a fresh page"
  ],
  "morning": [
   "One small step today",
   "Start where you are",
   "Small starts count",
   "Make room for yourself",
   "Ease into today",
   "A fresh page is yours"
  ],
  "lunch": [
   "Take a breather",
   "Make time for lunch",
   "How are you, really?",
   "There's still time",
   "A moment just for you",
   "Reset when you need to"
  ],
  "afternoon": [
   "A fresh start is yours",
   "Take the next small step",
   "A little break might help",
   "Slow is still forward",
   "Pick one thing that matters",
   "No need to rush it all"
  ],
  "evening": [
   "Make room to unwind",
   "Go easy on yourself",
   "Leave a little for tomorrow",
   "You've earned a break",
   "Let the evening be yours",
   "Take care of yourself"
  ],
  "night": [
   "Rest counts too",
   "Let today be enough",
   "Tomorrow is still there",
   "Leave the rest for tomorrow",
   "Call it a day when ready",
   "Get comfortable and rest"
  ]
 },
 "ko": {
  "any": [
   "내 속도로 가도 괜찮아요",
   "오늘도 내 편이 되어줘요",
   "작은 걸음도 충분해요",
   "다 해내지 않아도 돼요",
   "내 마음도 챙겨줘요",
   "잠깐 쉬어 가도 좋아요",
   "애쓴 마음도 소중해요",
   "하나씩 해도 괜찮아요",
   "오늘의 속도는 내가 정해요",
   "나를 다그치지 말아요",
   "다시 시작해도 괜찮아요",
   "지금의 나도 충분해요"
  ],
  "dawn": [
   "마음도 잠시 쉬어가요",
   "못다 한 일은 내려놓아요",
   "고민은 쉬고 나서 해요",
   "애쓴 마음에 쉼을 줘요",
   "쉬는 것도 나를 위한 일",
   "내일의 나에게 맡겨요"
  ],
  "morning": [
   "작은 기대 하나로 시작해요",
   "처음은 서툴러도 괜찮아요",
   "오늘도 나에게 다정하게",
   "가벼운 한 걸음부터 가요",
   "오늘의 나를 응원해요",
   "내 마음도 함께 챙겨요"
  ],
  "lunch": [
   "마음에도 쉼을 주세요",
   "바쁜 날에도 나를 챙겨요",
   "나를 위한 한 끼도 챙겨요",
   "숨 고르고 가도 괜찮아요",
   "오전의 아쉬움은 내려놓아요",
   "남은 하루도 내 속도로"
  ],
  "afternoon": [
   "조금 지쳤다면 쉬어가요",
   "하나만 해도 충분해요",
   "잠시 멈춰도 괜찮아요",
   "남은 일은 나눠서 해요",
   "마음에 여유를 남겨줘요",
   "한 번에 하나씩 해봐요"
  ],
  "evening": [
   "애쓴 마음을 다독여줘요",
   "오늘도 참 수고했어요",
   "남은 시간은 나를 위해",
   "해낸 만큼이면 충분해요",
   "마음은 쉬어가도 좋아요",
   "나에게 편안한 시간을"
  ],
  "night": [
   "다 못 끝내도 편히 쉬어요",
   "오늘의 나를 안아줘요",
   "아쉬움도 잠시 내려놔요",
   "내일을 위한 쉼을 챙겨요",
   "수고한 나에게 다정한 쉼",
   "오늘은 이만 쉬어도 돼요"
  ]
 }
};
const hash = value => { let result=0;for(const char of value)result=(result*31+char.charCodeAt(0))>>>0;return result; };
function pick(locale,hour,day,sky) {
 const slot=slotOf(hour),seed=hash(`${locale}:${day}:${slot}`),words=GREETINGS[locale];
 // Context is occasional. Encouragement is the everyday default, regardless of weather.
 const weekend=[0,6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());
 const context=locale==='en'
  ? sky==='rain'?["Let rainy days be slow"]:weekend&&slot==='morning'?["Let the weekend be yours"]:[]
  : sky==='rain'?["비 오는 날엔 조금 천천히"]:weekend&&slot==='morning'?["주말엔 내 마음도 챙겨요"]:[];
 const pool=context.length&&seed%6===0?context:(slot==='night'||slot==='dawn'?words[slot]:[...words.any,...words[slot]]);
 return pool[Math.floor(seed/6)%pool.length];
}
/** Stable through the current time slot; each language has its own copy and selection. @returns {[string,string]} */
export function greetingFor(hour,day,sky='none') { return [pick('en',hour,day,sky),pick('ko',hour,day,sky)]; }
