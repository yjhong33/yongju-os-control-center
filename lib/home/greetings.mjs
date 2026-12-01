// Written separately for each locale: these are not sentence-by-sentence translations.
export const slotOf = hour => hour < 5 ? 'dawn' : hour < 11 ? 'morning' : hour < 14 ? 'lunch' : hour < 17 ? 'afternoon' : hour < 21 ? 'evening' : 'night';
export const GREETINGS = {
 en: {
  any: ["Good to see you here", "One thing at a time", "Small steps still count", "You don't have to do it all", "There's room to start again", "Your pace is a good place to start", "Give yourself a little credit", "You can make room for a break", "A little effort goes a long way", "Keep it simple today", "You don't need a perfect day", "Progress can be quiet"],
  dawn: ["Get some rest when you can", "Nothing needs to be solved tonight", "This can wait until you've rested", "Take a breath and wind down", "Leave a little room for sleep", "You can pick this up tomorrow"],
  morning: ["Let's take today one step at a time", "Start with something that feels doable", "A fresh start doesn't have to be big", "Make a little room for yourself today", "Ease into your day", "You've got a fresh page today"],
  lunch: ["Take a breather", "Make some time for a real lunch", "Check in with yourself for a minute", "There's still plenty of day left", "Take a moment before the next thing", "You can reset in the middle of the day"],
  afternoon: ["A fresh start can happen at 3 p.m.", "Take the next small step", "A quick break might be just the thing", "You can slow down and keep going", "Pick one thing that matters to you", "There's no rush to do everything"],
  evening: ["Make a little room to unwind", "Give yourself an easier evening", "Leave a little for tomorrow", "A little downtime is well earned", "Let the evening be yours", "Take care of yourself after a long day"],
  night: ["Rest counts too", "Let that be enough for today", "You can pick this up tomorrow", "No need to finish everything tonight", "Call it a day when you're ready", "Time to get comfortable and recharge"],
 },
 ko: {
  any: ["조금 느려도 괜찮아요", "오늘의 나에게 조금 더 다정해져요", "작은 걸음도 소중한 시작이에요", "다 해내지 않아도 괜찮아요", "나에게 맞는 속도로 가면 돼요", "잠깐 쉬어 갈 여유도 챙겨요", "잘하고 싶은 마음만으로도 충분해요", "작은 선택 하나부터 해봐요", "오늘의 속도는 내가 정해도 돼요", "나를 너무 다그치지 말아요", "다시 시작할 기회는 늘 있어요", "내 편이 되어주는 하루면 좋겠어요"],
  dawn: ["지금은 마음도 잠시 쉬어가요", "못다 한 일은 잠깐 내려놓아도 돼요", "오늘의 고민은 쉬고 나서 살펴봐요", "애쓴 마음에 편안한 쉼을 건네요", "쉬어 가는 시간도 나를 위한 일이에요", "내일의 나에게 조금 맡겨두어요"],
  morning: ["작은 기대 하나로 하루를 열어봐요", "처음부터 잘하려 애쓰지 않아도 돼요", "오늘은 나에게 조금 더 친절해져요", "부담 없는 한 걸음부터 시작해요", "오늘의 나를 가볍게 응원해요", "내 마음도 챙기며 시작해요"],
  lunch: ["내 마음에도 쉬어 갈 틈을 주어요", "바쁜 하루 속에서도 나를 챙겨요", "나를 위한 한 끼도 잊지 말아요", "잠깐 숨 고르고 다시 가도 괜찮아요", "오전의 아쉬움은 내려놓아도 돼요", "남은 하루도 내 속도로 걸어가요"],
  afternoon: ["조금 지쳤다면 쉬어 가도 돼요", "지금 할 수 있는 하나면 충분해요", "잠깐 멈춰도 괜찮아요", "남은 일을 모두 안고 가지 않아도 돼요", "마음에 여유 한 칸을 남겨두어요", "한 번에 하나씩 해보아요"],
  evening: ["애쓴 마음을 다독이는 저녁이면 좋겠어요", "오늘의 나에게 수고했다고 말해줘요", "남은 시간은 나를 위해 써도 좋아요", "해낸 만큼만 돌아보아도 충분해요", "마음까지 바쁘게 보내지 않아도 돼요", "나를 위한 편안한 시간을 챙겨요"],
  night: ["다 끝내지 못해도 편히 쉬어요", "오늘의 나를 다정하게 보내줘요", "아쉬운 마음도 잠시 내려놓아요", "내일의 나에게 여유를 남겨주어요", "하루를 채운 나에게 따뜻한 쉼을 주어요", "오늘은 이만 쉬어도 괜찮아요"],
 },
};
const hash = value => { let result=0;for(const char of value)result=(result*31+char.charCodeAt(0))>>>0;return result; };
function pick(locale,hour,day,sky) {
 const slot=slotOf(hour),seed=hash(`${locale}:${day}:${slot}`),words=GREETINGS[locale];
 // Context is occasional. Encouragement is the everyday default, regardless of weather.
 const weekend=[0,6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());
 const context=locale==='en'
  ? sky==='rain'?["Rainy days can be slow days"]:weekend&&slot==='morning'?["Let the weekend be yours"]:[]
  : sky==='rain'?["비 오는 날엔 마음도 조금 천천히 가요"]:weekend&&slot==='morning'?["이번 주말엔 내 마음도 챙겨줘요"]:[];
 const pool=context.length&&seed%6===0?context:(slot==='night'||slot==='dawn'?words[slot]:[...words.any,...words[slot]]);
 return pool[Math.floor(seed/6)%pool.length];
}
/** Stable through the current time slot; each language has its own copy and selection. @returns {[string,string]} */
export function greetingFor(hour,day,sky='none') { return [pick('en',hour,day,sky),pick('ko',hour,day,sky)]; }
