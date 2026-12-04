/**
 * Brand (UX-18). Each brand position has its own name:
 *  - installed app / document title: "Curlio" (UX-20; manifest, layout metadata);
 *  - header (mobile top bar and desktop sidebar): the app icon (Moment mark tile, UX-20) + "Yongju Hong";
 *  - start (launch-screen.tsx): the Moment mark (open ring + dot) + "Curlio", "Moment Lab" below (UX-26 design);
 *  - installed-app icons (public/app-icon*.png, also Android's system splash), header icon and favicon: since 2026-12-04
 *    the Home gauge over the alpine dusk ridge (owner choice "B"; replaced the lavender tile with an orange ring).
 * "Yongju Hong" is Source Serif 4 Medium (SIL Open Font License 1.1, © Adobe) and "Curlio" is Fraunces at wght 500 /
 * opsz 40 (SIL OFL 1.1, © The Fraunces Project Authors); licences in docs/design/fonts. Both are converted to outlines,
 * so no font file loads and nothing shifts when they appear. Visible names stay real text for assistive tech.
 */
const CURLIO = "M1316 -366Q1314 -294 1276 -223Q1237 -152 1166 -93Q1095 -34 995 1Q894 36 768 36Q556 36 402 -57Q248 -150 164 -313Q81 -477 81 -690Q81 -851 130 -987Q180 -1122 270 -1222Q360 -1323 482 -1378Q603 -1433 747 -1433Q849 -1433 913 -1412Q977 -1391 1013 -1370Q1050 -1349 1068 -1349Q1090 -1349 1103 -1368Q1116 -1386 1129 -1404Q1142 -1423 1164 -1423Q1178 -1423 1188 -1414Q1198 -1405 1204 -1382L1310 -1034Q1316 -1014 1307 -1000Q1297 -985 1278 -981Q1259 -978 1244 -986Q1229 -994 1220 -1013Q1165 -1135 1099 -1208Q1032 -1281 954 -1314Q875 -1346 782 -1346Q689 -1346 610 -1305Q531 -1263 474 -1185Q416 -1108 384 -998Q352 -889 352 -753Q352 -545 417 -401Q482 -257 595 -182Q708 -107 852 -107Q995 -107 1096 -176Q1197 -245 1248 -368Q1258 -387 1268 -394Q1279 -400 1292 -398Q1305 -396 1310 -388Q1316 -380 1316 -366ZM2133 -116V-183L2126 -188V-751Q2126 -773 2119 -782Q2112 -792 2097 -794L2035 -797Q2019 -800 2012 -807Q2005 -814 2005 -825Q2005 -838 2014 -847Q2022 -855 2043 -862L2232 -927Q2262 -938 2281 -943Q2300 -948 2316 -948Q2341 -948 2354 -934Q2367 -920 2367 -897V-135Q2367 -109 2376 -96Q2385 -82 2403 -77L2447 -67Q2463 -62 2471 -54Q2479 -45 2479 -33Q2479 -18 2468 -9Q2458 0 2435 0H2235Q2190 0 2161 -32Q2133 -63 2133 -116ZM1508 -270V-751Q1508 -773 1501 -782Q1494 -792 1478 -794L1416 -797Q1400 -800 1394 -807Q1387 -814 1387 -825Q1387 -838 1395 -847Q1403 -855 1425 -862L1613 -927Q1645 -939 1664 -944Q1683 -948 1696 -948Q1723 -948 1736 -934Q1748 -920 1748 -897V-304Q1748 -210 1794 -164Q1839 -117 1914 -117Q1961 -117 2013 -140Q2066 -164 2123 -213L2164 -248L2202 -210L2161 -174Q2042 -65 1952 -21Q1862 23 1782 23Q1659 23 1584 -56Q1508 -134 1508 -270ZM2905 -520Q2905 -663 2946 -760Q2987 -856 3053 -906Q3119 -955 3193 -955Q3283 -955 3332 -904Q3382 -853 3382 -760Q3382 -683 3349 -644Q3316 -606 3264 -606Q3212 -606 3185 -634Q3157 -662 3157 -714L3157 -748Q3156 -781 3141 -797Q3127 -813 3093 -813Q3054 -813 3018 -781Q2982 -750 2959 -685Q2936 -621 2936 -522ZM2925 -897 2936 -651V-136Q2936 -112 2947 -99Q2958 -87 2984 -82L3074 -69Q3094 -66 3103 -57Q3113 -49 3113 -33Q3113 -18 3101 -9Q3090 0 3068 0H2626Q2604 0 2593 -9Q2582 -18 2582 -33Q2582 -45 2590 -54Q2598 -62 2615 -67L2660 -77Q2678 -82 2687 -95Q2696 -108 2696 -134V-751Q2696 -772 2689 -782Q2682 -791 2666 -794L2604 -796Q2589 -799 2582 -807Q2575 -814 2575 -825Q2575 -838 2583 -847Q2591 -855 2613 -862L2798 -925Q2837 -939 2856 -944Q2874 -948 2885 -948Q2904 -948 2913 -936Q2922 -924 2925 -897ZM3803 -1429V-135Q3803 -109 3812 -96Q3821 -82 3839 -77L3883 -67Q3899 -62 3907 -54Q3915 -45 3915 -33Q3915 -18 3904 -9Q3894 0 3871 0H3492Q3470 0 3460 -9Q3449 -18 3449 -33Q3449 -45 3457 -53Q3465 -62 3481 -67L3527 -77Q3545 -83 3553 -96Q3562 -108 3562 -135V-1283Q3562 -1305 3555 -1314Q3548 -1324 3533 -1326L3471 -1329Q3455 -1332 3448 -1339Q3441 -1346 3441 -1358Q3441 -1371 3450 -1379Q3458 -1387 3479 -1395L3668 -1459Q3700 -1471 3718 -1476Q3737 -1481 3751 -1481Q3777 -1481 3790 -1467Q3803 -1453 3803 -1429ZM4363 -898V-135Q4363 -109 4372 -96Q4381 -82 4399 -77L4443 -67Q4460 -62 4468 -54Q4475 -45 4475 -33Q4475 -18 4465 -9Q4454 0 4431 0H4052Q4030 0 4020 -9Q4009 -18 4009 -33Q4009 -45 4017 -53Q4024 -62 4041 -67L4087 -77Q4105 -83 4114 -96Q4122 -108 4122 -135V-752Q4122 -773 4116 -783Q4109 -792 4093 -794L4031 -797Q4015 -800 4008 -807Q4002 -815 4002 -826Q4002 -839 4010 -847Q4018 -856 4039 -863L4228 -928Q4260 -940 4279 -944Q4297 -949 4311 -949Q4337 -949 4350 -935Q4363 -921 4363 -898ZM4223 -1115Q4153 -1115 4110 -1153Q4067 -1191 4067 -1252Q4067 -1313 4110 -1351Q4153 -1389 4223 -1389Q4294 -1389 4337 -1351Q4381 -1313 4381 -1252Q4381 -1191 4337 -1153Q4294 -1115 4223 -1115ZM5066 -955Q5214 -955 5326 -892Q5439 -830 5502 -719Q5566 -609 5566 -464Q5566 -324 5501 -214Q5436 -103 5322 -40Q5208 23 5058 23Q4910 23 4798 -39Q4686 -102 4622 -212Q4559 -323 4559 -466Q4559 -608 4623 -718Q4688 -828 4802 -891Q4916 -955 5066 -955ZM5134 -60Q5208 -71 5255 -125Q5302 -180 5316 -274Q5331 -369 5309 -501Q5288 -633 5242 -719Q5197 -805 5132 -844Q5068 -882 4991 -871Q4916 -860 4869 -806Q4822 -751 4808 -656Q4794 -562 4815 -430Q4837 -300 4883 -213Q4929 -127 4993 -88Q5057 -49 5134 -60Z";

/** The app icon in the header (UX-20; 2026-12-04 owner choice "B"): the Home gauge rising over the alpine ridge at dusk,
 *  same artwork as public/favicon.svg and the installed-app icons. Gradient ids are per instance: a shared id drew
 *  nothing in Chrome when the first copy sat in the hidden desktop sidebar. */
export function YIcon({ size = 28 }: { size?: number }) {
  const u = "yi" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return <svg className="yh-icon" width={size} height={size} viewBox="0 0 1024 1024" aria-hidden="true" focusable="false">
    <defs><clipPath id={`${u}c`}><rect width="1024" height="1024" rx="230"/></clipPath><linearGradient id={`${u}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#244f62"/><stop offset=".42" stopColor="#4b778b"/><stop offset=".6" stopColor="#8ca2a8"/><stop offset=".69" stopColor="#d6bfa6"/><stop offset=".74" stopColor="#9a9a90"/></linearGradient><linearGradient id={`${u}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a7486"/><stop offset="1" stopColor="#2b4953"/></linearGradient><linearGradient id={`${u}n`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f3437"/><stop offset="1" stopColor="#0d1a1b"/></linearGradient><linearGradient id={`${u}p`} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#a5d3c8"/><stop offset="1" stopColor="#f0f4f3"/></linearGradient><radialGradient id={`${u}g`}><stop offset="0" stopColor="#fff" stopOpacity=".75"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></radialGradient></defs><g clipPath={`url(#${u}c)`}><rect width="1024" height="1024" fill={`url(#${u}s)`}/><path d="M0 724L150 676L300 700L470 640L600 566L660 580L730 560L860 632L1024 664V1024H0Z" fill={`url(#${u}f)`}/><path d="M0 812C170 750 300 790 450 770S760 712 1024 790V1024H0Z" fill={`url(#${u}n)`}/><path d="M765.3 407.7A318 318 0 0 1 787.4 759" fill="none" stroke="#f0f4f3" strokeOpacity=".32" strokeWidth="30" strokeLinecap="round"/><path d="M236.6 759A318 318 0 0 1 765.3 407.7" fill="none" stroke={`url(#${u}p)`} strokeWidth="58" strokeLinecap="round"/><circle cx="765.3" cy="407.7" r="120" fill={`url(#${u}g)`}/><circle cx="765.3" cy="407.7" r="44" fill="#fff"/></g>
  </svg>;
}

/** The gauge mark: Home's arc (72% earned, the rest a faint track) with a bright head dot — the icon without its scene.
 *  Its parts carry classes so the start screen can animate them (layout.tsx PAINT_BOOT). Colour comes from `--curlio-accent`. */
export function MomentMark({ size = 44 }: { size?: number }) {
  return <svg className="yh-moment" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <g className="yh-moment-orbit"><path d="M38.34 16.12A18 18 0 0 1 39.59 36" fill="none" stroke="var(--curlio-accent)" strokeOpacity=".32" strokeWidth="2.2" strokeLinecap="round" /><path className="yh-moment-ring" d="M8.41 36A18 18 0 0 1 38.34 16.12" pathLength={1} strokeDasharray="1" fill="none" stroke="var(--curlio-accent)" strokeWidth="3.6" strokeLinecap="round" /><circle className="yh-moment-dot" cx="38.34" cy="16.12" r="3.4" fill="var(--curlio-accent)" /></g>
  </svg>;
}

/** "Curlio" in Fraunces, at the size it would have as live text of `fontSize` px (the start screen paints before any
 *  stylesheet). The box is the glyphs' ink, so it centres optically beside the mark. */
export function CurlioMark({ fontSize }: { fontSize: number }) {
  return <svg className="yh-mark" width={Math.round(fontSize * 5485 / 2000)} height={Math.round(fontSize * 1517 / 2000)} viewBox="81 -1481 5485 1517" aria-hidden="true" focusable="false"><path d={CURLIO} fill="currentColor" /></svg>;
}

import { useId } from "react";
import { BRAND_NAME } from "@/lib/app-edition.mjs";

/** Header brand: icon + the name. Height follows the parent's font size, so large-text settings scale it. */
export default function BrandLockup({ className, name = BRAND_NAME }: { className?: string; name?: string }) {
  return <span className={`yh-brand${className ? ` ${className}` : ""}`}>
    <YIcon />
    {/* System font (2026-11-22, user request: less "designed", more iPhone): the name as text, not serif glyph paths. */}
    {name && <span className={`yh-wordmark-text${name === "30 Days" ? " yh-wordmark-30" : ""}`}>{name}</span>}
  </span>;
}
