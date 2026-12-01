/** Presentation stages of the existing 0–100 habit index; no change to the score formula. */
export const HABIT_STAGES = [
 {key:'seed',min:0,ko:'씨앗',en:'Seed',lineKo:'작은 시작이 자라고 있어요.',lineEn:'Every small beginning has room to grow.'},
 {key:'sprout',min:20,ko:'새싹',en:'Sprout',lineKo:'다시 이어가는 힘이 자라고 있어요.',lineEn:'You’re learning to return, one day at a time.'},
 {key:'flower',min:40,ko:'꽃',en:'Flower',lineKo:'쌓아 온 실천이 꽃을 피우고 있어요.',lineEn:'The care you’ve put in is beginning to bloom.'},
 {key:'fruit',min:60,ko:'열매',en:'Fruit',lineKo:'꾸준함이 하나씩 열매를 맺고 있어요.',lineEn:'Your steady effort is beginning to bear fruit.'},
 {key:'rooted',min:80,ko:'뿌리',en:'Roots',lineKo:'실천이 일상에 단단히 자리 잡아가요.',lineEn:'Your practice is finding a lasting place in your day.'},
];
export function habitStageAt(value) {
 return HABIT_STAGES.findLast(stage=>Number.isFinite(value)&&value>=stage.min)??HABIT_STAGES[0];
}
