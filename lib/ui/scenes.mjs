// Real landscape photographs for Home and project covers (owner, 2026-12-04: "not fantasy — real, spectacular places,
// like Baengnokdam or the Jungfrau"). One is chosen per app launch before first paint (app/layout.tsx SCENE_BOOT).
// Each is a freely licensed Wikimedia Commons photo, cropped to 2:3 portrait and resized to 1024×1536 WebP; the credit
// list is shown on Profile → 사진 출처. Fields: file (public/scenes/<file>.webp), home/cover vertical focus %, top shade
// (0–1, keeps white hero text readable over a bright sky), Korean/English place names and attribution.
export const SCENES = [
  { file: 'hallasan-winter', home: 30, cover: 58, shade: 0.34, ko: '한라산 백록담 · 겨울', en: 'Baengnokdam, Hallasan · winter', author: 'Sadopaul', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', source: 'https://commons.wikimedia.org/wiki/File:Baengnokdam_(2025-01)_3.jpg' },
  { file: 'jungfrau-alpenglow', home: 40, cover: 56, shade: 0.12, ko: '아이거·묀히·융프라우 · 노을', en: 'Eiger, Mönch and Jungfrau · alpenglow', author: 'Abexus', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', source: 'https://commons.wikimedia.org/wiki/File:Eiger,_M%C3%B6nch_and_Jungfrau_at_sunset.jpg' },
  { file: 'hallasan-autumn', home: 34, cover: 62, shade: 0.3, ko: '한라산 백록담 · 가을', en: 'Baengnokdam, Hallasan · autumn', author: 'Joshua0608', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', source: 'https://commons.wikimedia.org/wiki/File:The_Peak_of_Hallasan,_Baengnokdam_1.jpg' },
  { file: 'jungfrau-wengen', home: 24, cover: 40, shade: 0.44, ko: '벵엔에서 본 융프라우', en: 'Jungfrau from Wengen', author: 'Evi Ackermann', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', source: 'https://commons.wikimedia.org/wiki/File:Eiger_M%C3%B6nch_Jungfrau_und_das_Dorf_Wengen.jpg' },
  { file: 'lake-thun-dawn', home: 36, cover: 54, shade: 0.2, ko: '툰 호수의 새벽', en: 'Lake Thun at dawn', author: 'Paradise Chronicle', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', source: 'https://commons.wikimedia.org/wiki/File:Eiger,_M%C3%B6nch_and_Jungfrau_and_Niesen_-_Lake_Thun_at_Thun.jpg' },
  { file: 'grindelwald-first', home: 30, cover: 52, shade: 0.34, ko: '그린델발트 피르스트', en: 'Grindelwald First', author: 'Bob Tan', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', source: 'https://commons.wikimedia.org/wiki/File:The_Eiger,_Monch_and_Jungfrau_from_the_First_cable_car_station_100622.jpg' },
];
