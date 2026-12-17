// 30일 습관: 오늘의 체크리스트. 위젯 안에만 기록하며 앱과 동기화하지 않는다.
const HABITS = ["06:50 기상", "기상 직후 물", "운동", "손톱 안 물어뜯기", "퇴근 후 눕지 않기", "일일회고", "책읽기", "코딩 익숙해지기"];
const N = HABITS.length, ROUND = 30;

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);
const weekdayLabels = (locale, firstWeekday = 0, width = "narrow") => daysFrom(3 + firstWeekday, 7).map(day => sayDay(day, locale, { weekday: width }));

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

// 앱(30 Days)의 보라·라벤더 톤
const S = system({ ground: { light: "#ECE8FB", dark: "#16132A" }, well: { light: "#DCD4F8", dark: "#251F45" }, ink: { light: "#1D1640", dark: "#F1EEFF" }, gray: { light: "#1D1640BF", dark: "#F1EEFFB8" }, accent: { light: "#5A3FD0", dark: "#B7A6FF" }, muted: { light: "#1D1640B8", dark: "#F1EEFF9E" } });
const { t, second, hero, main, root: base } = S;
const INK25 = { color: S.ink, opacity: 0.25 }, LEFT = { maxWidth: "infinity", frameAlign: "leading" }, WIDE = { maxWidth: "infinity", margin: { horizontal: -4, bottom: -4 } };

const today = ctx => dayOf(ctx.now, ctx.timeZone);
const doneOn = (ctx, day) => ((ctx.state.log || {})[day] || []).filter(n => HABITS.includes(n));
const shareOn = (ctx, day) => doneOn(ctx, day).length / N;
const roundOf = ctx => { const d = today(ctx), s = ctx.state.start ?? d, k = Math.max(0, Math.floor((d - s) / ROUND)); return { first: s + k * ROUND, n: d - (s + k * ROUND) + 1 }; };
const touch = ctx => { const d = today(ctx), log = ctx.state.log || (ctx.state.log = {}); ctx.state.start ??= d; for (const k of Object.keys(log)) if (+k < d - 60) delete log[k]; log[d] ??= []; return log[d]; };

widget = {
  layout: 2,
  initialState: { log: {}, start: null },   // log: 날짜(일 번호)별로 체크한 습관, 탭한 순서대로
  refreshMinutes: 720,
  leftOut: { medium: ["undo"], large: ["undo"], extraLarge: ["undo"] },   // 행을 다시 누르면 체크가 풀린다
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    toggle(ctx, a) { const list = touch(ctx), i = list.indexOf(a.name); if (i >= 0) list.splice(i, 1); else list.push(a.name); },
    undo(ctx) { touch(ctx).pop(); },
  },
  render(ctx) {
    const f = ctx.family, H = ctx.height, d = today(ctx), done = doneOn(ctx, d), left = N - done.length, all = left === 0;
    const root = { ...base, align: "leading", spacing: 0 };
    const big = f === "large" ? 28 : 34;
    const count = hero(all ? "오늘 습관" : "남은 습관", all ? "완료" : left + "개", big);
    const tick = (on, name) => Icon(on ? "check-circle" : "circle", { style: on ? "fill" : "regular", font: 20, color: on ? S.accent : S.muted, label: on ? "완료" : "남음" });
    const days = weekOf(d, 1), todayAt = days.indexOf(d);
    // 습관마다 이번 주 7일 도장 (extraLarge, extraWide)
    const habitWeek = name => { const data = days.map(day => (day <= d && doneOn(ctx, day).includes(name) ? 1 : 0));
      return Dots({ data, columns: 7, gap: 0.4, color: S.accent, today: todayAt, width: 98, height: 12, label: "이번 주 " + data.filter(Boolean).length + "일" }); };
    const row = (h, marks) => name => { const on = done.includes(name);
      return Button({ action: "toggle", args: { name } }, HStack({ spacing: 12, height: h, maxWidth: "infinity" }, tick(on, name), on ? t(name, 15, "regular", { color: S.muted, ...LEFT }) : t(name, 15, "semibold", LEFT), marks ? habitWeek(name) : null)); };
    const list = (h, head, marks) => List({ id: "habits", spacing: 0 }, head ? Header({ height: 32 }, t(head, 15, "semibold", { minScale: 0.8, ...LEFT })) : null, HABITS.map(row(h, marks)));
    // 이번 주: 하루 한 줄, 채운 만큼 자라는 막대
    const week = (barH, colW) => { const labels = weekdayLabels("ko-KR", 1), kept = days.filter(day => day <= d && shareOn(ctx, day) > 0).length;
      return ZStack({ label: "이번 주 " + (todayAt + 1) + "일 중 " + kept + "일 체크" }, HStack({ spacing: 0 }, days.map((day, i) => { const s = day > d ? 0 : shareOn(ctx, day), now = day === d;
        return VStack({ spacing: 4, width: colW }, ZStack({ align: "bottom", width: colW, height: barH }, Capsule({ fill: s > 0 ? S.accent : now ? S.ink : INK25, width: 8, height: Math.max(8, s * barH) })),
          t(labels[i], 13, now ? "semibold" : "regular", { color: now ? S.ink : S.muted })); }))); };
    // 30일 라운드: 하루 한 칸, 그날 체크한 만큼 진해진다
    const dotsH = (w, c = 15) => Math.round(w / c * ROUND / c);
    const round = (w, c = 15) => { const r = roundOf(ctx), data = daysFrom(r.first, ROUND).map(day => (day > d ? 0 : shareOn(ctx, day)));
      return VStack({ align: "leading", spacing: 8, width: w },
        HStack({ spacing: 8 }, t("30일 라운드", 15, "semibold"), Spacer({ minLength: 0 }), second(r.n + "일째 · " + (ROUND - r.n) + "일 남음", 13, { fixedSize: true })),
        Dots({ data, columns: c, gap: 0.35, color: S.accent, today: r.n - 1, width: w, height: dotsH(w, c), label: "30일 중 " + r.n + "일째" })); };
    const stamps = (cols, o) => Dots({ data: HABITS.map(n => (done.includes(n) ? 1 : 0)), columns: cols, gap: 0.4, color: S.accent, label: N + "개 중 " + done.length + "개 완료", ...o });

    if (f === "small") {
      // 다 끝나면 같은 자리의 버튼이 마지막 체크를 푼다: 같은 action, 같은 args
      const last = done[done.length - 1], name = all ? last : HABITS.find(n => !done.includes(n));
      const undo = Button({ action: "undo", hidden: !done.length || all }, Icon("arrow-bend-up-left", { label: "마지막 체크 취소, " + (last || "없음"), font: 17, weight: "semibold", color: S.gray, width: 32, height: 32 }));
      return VStack(root, HStack({ align: "top", spacing: 0 }, count, Spacer({ minLength: 0 }), undo), Spacer({ minLength: 0 }),
        stamps(N, { maxWidth: "infinity" }), Spacer({ minLength: 0 }),
        Button({ action: "toggle", args: { name } }, HStack({ spacing: 6, height: 40, padding: { leading: 12, trailing: 16 }, background: S.ink, cornerRadius: 12, ...WIDE },
          Icon(all ? "arrow-bend-up-left" : "circle", { font: 17, weight: "semibold", color: S.ground, label: all ? "체크 취소, " + name : "남음" }),
          t(all ? "되돌리기" : name, 13, "semibold", { color: S.ground, lineLimit: 2, ...LEFT }))));
    }
    if (f === "medium") return HStack({ ...root, align: "top", spacing: 20 },
      VStack({ align: "leading", spacing: 0, width: 100, maxHeight: "infinity" }, count, Spacer({ minLength: 0 }), stamps(4, { width: 100, height: 46 })),
      VStack({ ...FULL, margin: { vertical: -4 } }, list((H - 64) / 3, "오늘 체크")));
    const topH = f === "large" ? 64 : 72, top = HStack({ align: "top", spacing: 16, height: topH, frameAlign: "top" }, count, Spacer({ minLength: 0 }), week(36, 22));
    if (f === "extraWide") { const col = (ctx.width - 72) / 2;
      return HStack({ ...root, align: "top", spacing: 32 },
        VStack({ align: "leading", spacing: 16, width: col, maxHeight: "infinity" }, top, Spacer({ minLength: 0 }), round(col, 10)),
        VStack({ ...FULL, margin: { vertical: -4 } }, list(Math.max(32, Math.floor((H - 32) / N)), null, true))); }
    if (f === "extraLarge") { const w = ctx.width - 40, block = 16 + 24 + 8 + dotsH(w);
      return VStack(root, top, VStack({ height: block, frameAlign: "top", padding: { top: 16 } }, round(w)),
        VStack({ ...FULL, margin: { bottom: -4 }, padding: { top: 8 } }, list(Math.min(48, Math.floor((H - 36 - topH - block - 8) / N)), null, true))); }
    return VStack(root, top, VStack({ ...FULL, margin: { bottom: -4 } }, list(Math.max(32, Math.floor((H - 36 - topH) / N)))));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const n = doneOn(ctx, today(ctx)).length; return Gauge({ value: n, max: N, valueLabel: String(n), label: "습관", style: "circularCapacity" }); },
    rectangular: ctx => { const n = doneOn(ctx, today(ctx)).length;
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text("오늘 습관", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(n === N ? "모두 완료" : (N - n) + "개 남음 · " + n + "개 완료", { font: 15, lineLimit: 1, minScale: 0.6 }), Progress({ value: n, total: N })); },
    inline: ctx => Text("습관 " + doneOn(ctx, today(ctx)).length + "/" + N + " 완료", { lineLimit: 1 }),
  },
};
