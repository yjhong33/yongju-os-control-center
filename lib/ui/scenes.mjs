// Real landscape photographs for Home and project covers (owner, 2026-12-04: "not fantasy — real, spectacular places,
// like Baengnokdam or the Jungfrau"). One is chosen per app launch before first paint (app/layout.tsx SCENE_BOOT).
// Each is a freely licensed Wikimedia Commons photo, cropped to 2:3 portrait and resized to 1024×1536 WebP; the credit
// list is shown on Profile → 사진 출처. Fields: file (public/scenes/<file>.webp), home/cover vertical focus %, top shade
// (0–1, keeps white hero text readable over a bright sky), Korean/English place names and attribution.
export const SCENES = [
  { file: 'hallasan-winter', home: 30, cover: 58, shade: 0.34, ko: '한라산 백록담 · 겨울', en: 'Baengnokdam, Hallasan · winter', author: 'Sadopaul', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', source: 'https://commons.wikimedia.org/wiki/File:Baengnokdam_(2025-01)_3.jpg' },
  { file: 'jungfrau-alpenglow', home: 40, cover: 56, shade: 0.12, ko: '아이거·묀히·융프라우 · 노을', en: 'Eiger, Mönch and Jungfrau · alpenglow', author: 'Abexus', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', source: 'https://commons.wikimedia.org/wiki/File:Eiger,_M%C3%B6nch_and_Jungfrau_at_sunset.jpg' },
];
