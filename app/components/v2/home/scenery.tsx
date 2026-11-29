import { useId } from "react";

/**
 * Landscape behind the Home hero and the project header (2026-11-24, user reference: mountains, a city and a tower
 * under the sky). Vector only — no photos to download — so it paints with the page and recolours by time of day and
 * weather through CSS variables (--sc-far, --sc-mid, --sc-near, --sc-city, --sc-light, --sc-snow). Drawn 1200 wide;
 * phones see the middle (tower and city), wide screens see more ridge. Paths generated once from a fixed seed.
 */
export const SCENERY = {
  far2: "M0 200 L0 58.0 C18.3 55.0 73.3 40.3 110.0 40.0 C146.7 39.7 185.0 57.7 220.0 56.0 C255.0 54.3 286.7 31.0 320.0 30.0 C353.3 29.0 380.0 50.7 420.0 50.0 C460.0 49.3 516.7 26.3 560.0 26.0 C603.3 25.7 636.7 46.7 680.0 48.0 C723.3 49.3 775.0 33.3 820.0 34.0 C865.0 34.7 906.7 51.7 950.0 52.0 C993.3 52.3 1038.3 35.7 1080.0 36.0 C1121.7 36.3 1180.0 51.0 1200.0 54.0 L1200 200 Z",
  far: "M0 200 L0 80.0 C15.0 77.0 61.7 62.7 90.0 62.0 C118.3 61.3 141.7 78.3 170.0 76.0 C198.3 73.7 231.7 49.0 260.0 48.0 C288.3 47.0 311.7 70.7 340.0 70.0 C368.3 69.3 400.0 44.7 430.0 44.0 C460.0 43.3 490.0 64.7 520.0 66.0 C550.0 67.3 580.0 50.7 610.0 52.0 C640.0 53.3 670.0 75.0 700.0 74.0 C730.0 73.0 760.0 47.0 790.0 46.0 C820.0 45.0 851.7 66.3 880.0 68.0 C908.3 69.7 931.7 54.3 960.0 56.0 C988.3 57.7 1021.7 77.7 1050.0 78.0 C1078.3 78.3 1105.0 59.0 1130.0 58.0 C1155.0 57.0 1188.3 69.7 1200.0 72.0 L1200 200 Z",
  mid: "M0 200 L0 112.0 C13.3 110.3 51.7 101.3 80.0 102.0 C108.3 102.7 140.0 117.0 170.0 116.0 C200.0 115.0 230.0 97.0 260.0 96.0 C290.0 95.0 320.0 109.3 350.0 110.0 C380.0 110.7 415.0 103.7 440.0 100.0 C465.0 96.3 480.0 87.3 500.0 88.0 C520.0 88.7 535.0 100.3 560.0 104.0 C585.0 107.7 620.0 109.7 650.0 110.0 C680.0 110.3 710.0 105.0 740.0 106.0 C770.0 107.0 800.0 117.3 830.0 116.0 C860.0 114.7 890.0 99.0 920.0 98.0 C950.0 97.0 980.0 109.3 1010.0 110.0 C1040.0 110.7 1068.3 101.3 1100.0 102.0 C1131.7 102.7 1183.3 112.0 1200.0 114.0 L1200 200 Z",
  near: "M0 200 L0 146.0 C6.7 147.5 26.7 153.0 40.0 155.0 C53.3 156.9 66.7 157.9 80.0 157.7 C93.3 157.5 106.7 155.4 120.0 154.0 C133.3 152.6 146.7 150.2 160.0 149.4 C173.3 148.6 186.7 148.6 200.0 149.1 C213.3 149.6 226.7 151.7 240.0 152.4 C253.3 153.1 266.7 154.2 280.0 153.5 C293.3 152.8 306.7 150.6 320.0 148.2 C333.3 145.7 346.7 141.4 360.0 138.8 C373.3 136.1 386.7 133.1 400.0 132.2 C413.3 131.3 426.7 132.0 440.0 133.3 C453.3 134.6 466.7 137.9 480.0 139.9 C493.3 141.9 506.7 144.5 520.0 145.5 C533.3 146.5 546.7 146.2 560.0 145.8 C573.3 145.5 586.7 143.7 600.0 143.4 C613.3 143.1 626.7 142.8 640.0 143.9 C653.3 145.1 666.7 147.8 680.0 150.2 C693.3 152.5 706.7 156.3 720.0 158.1 C733.3 159.9 746.7 161.3 760.0 160.9 C773.3 160.5 786.7 158.1 800.0 155.8 C813.3 153.5 826.7 149.4 840.0 147.0 C853.3 144.7 866.7 142.4 880.0 141.6 C893.3 140.8 906.7 141.6 920.0 142.1 C933.3 142.6 946.7 144.4 960.0 144.7 C973.3 145.0 986.7 144.8 1000.0 143.7 C1013.3 142.5 1026.7 139.8 1040.0 138.0 C1053.3 136.2 1066.7 133.5 1080.0 132.9 C1093.3 132.2 1106.7 132.6 1120.0 134.2 C1133.3 135.8 1146.7 139.6 1160.0 142.5 C1173.3 145.4 1193.3 150.2 1200.0 151.7 L1200 200 Z",
  trees: "M52.0 159.0 Q56.0 146.0 60.0 159.0 Z M74.0 159.7 Q79.0 144.0 84.0 159.7 Z M121.1 155.3 Q125.0 142.6 128.9 155.3 Z M235.8 154.4 Q240.0 140.9 244.2 154.4 Z M279.0 155.1 Q286.0 134.1 293.0 155.1 Z M303.9 152.3 Q309.0 136.3 314.1 152.3 Z M328.1 147.5 Q332.0 134.7 335.9 147.5 Z M350.2 141.9 Q355.0 126.9 359.8 141.9 Z M442.6 136.2 Q447.0 122.2 451.4 136.2 Z M464.1 140.1 Q470.0 121.8 475.9 140.1 Z M512.0 147.1 Q516.0 134.2 520.0 147.1 Z M579.8 146.3 Q585.0 130.0 590.2 146.3 Z M625.7 145.3 Q631.0 128.8 636.3 145.3 Z M670.9 151.6 Q677.0 132.8 683.1 151.6 Z M717.5 160.6 Q723.0 143.4 728.5 160.6 Z M739.8 162.8 Q746.0 143.7 752.2 162.8 Z M787.8 159.3 Q792.0 145.9 796.2 159.3 Z M833.7 149.4 Q838.0 135.7 842.3 149.4 Z M857.1 145.4 Q861.0 132.7 864.9 145.4 Z M877.7 143.4 Q884.0 124.0 890.3 143.4 Z M900.3 143.4 Q907.0 123.0 913.7 143.4 Z M947.2 146.4 Q953.0 128.6 958.8 146.4 Z M970.7 146.9 Q976.0 130.4 981.3 146.9 Z M992.0 145.8 Q999.0 124.7 1006.0 145.8 Z M1016.0 142.9 Q1022.0 124.4 1028.0 142.9 Z M1062.0 135.9 Q1068.0 117.6 1074.0 135.9 Z M1084.5 134.4 Q1091.0 114.5 1097.5 134.4 Z M1156.1 144.5 Q1160.0 131.9 1163.9 144.5 Z M1178.7 150.2 Q1183.0 136.3 1187.3 150.2 Z",
  caps: "M0 0 H1200 V52 L1200 49.0 L1170 53.3 L1140 49.9 L1110 54.7 L1080 51.6 L1050 56.3 L1020 52.8 L990 57.0 L960 52.8 L930 56.3 L900 51.6 L870 54.7 L840 49.9 L810 53.3 L780 49.0 L750 53.1 L720 49.5 L690 54.2 L660 51.0 L630 55.8 L600 52.5 L570 56.9 L540 53.0 L510 56.7 L480 52.1 L450 55.3 L420 50.4 L390 53.7 L360 49.2 L330 53.0 L300 49.2 L270 53.7 L240 50.4 L210 55.3 L180 52.1 L150 56.7 L120 53.0 L90 56.9 L60 52.5 L30 55.8 L0 51.0 Z",
  tower: "M499 90 L499.5 54 L500.5 54 L501 90 Z M496.6 62 h6.8 v3.4 h-6.8 Z M497.6 59 h4.8 v3 h-4.8 Z M499.75 42 h0.5 v12 h-0.5 Z",
  city: "M600 112 V95 h5 V112 Z M606 112 V95 h8 V112 Z M617 112 V98 h9 V112 Z M631 112 V98 h6 V112 Z M642 112 V88 h9 V112 Z M652 112 V104 h5 V112 Z M662 112 V98 h5 V112 Z M670 112 V88 h6 V112 Z M678 112 V95 h7 V112 Z M690 112 V83 h5 V112 Z M696 112 V83 h7 V112 Z M706 112 V88 h7 V112 Z M715 112 V101 h5 V112 Z M722 112 V95 h6 V112 Z M729 112 V95 h5 V112 Z M735 112 V83 h8 V112 Z M744 112 V83 h9 V112 Z M755 112 V92 h7 V112 Z M767 112 V92 h6 V112 Z M778 112 V92 h5 V112 Z M784 112 V104 h9 V112 Z M798 112 V92 h8 V112 Z",
  windows: "M601 98h1.1v1.2h-1.1ZM601 106h1.1v1.2h-1.1ZM607 102h1.1v1.2h-1.1ZM610 106h1.1v1.2h-1.1ZM624 105h1.1v1.2h-1.1ZM618 109h1.1v1.2h-1.1ZM624 109h1.1v1.2h-1.1ZM635 101h1.1v1.2h-1.1ZM635 109h1.1v1.2h-1.1ZM646 91h1.1v1.2h-1.1ZM649 99h1.1v1.2h-1.1ZM646 103h1.1v1.2h-1.1ZM649 103h1.1v1.2h-1.1ZM643 107h1.1v1.2h-1.1ZM646 107h1.1v1.2h-1.1ZM663 105h1.1v1.2h-1.1ZM663 109h1.1v1.2h-1.1ZM674 95h1.1v1.2h-1.1ZM671 107h1.1v1.2h-1.1ZM674 107h1.1v1.2h-1.1ZM682 98h1.1v1.2h-1.1ZM679 102h1.1v1.2h-1.1ZM682 106h1.1v1.2h-1.1ZM700 98h1.1v1.2h-1.1ZM700 106h1.1v1.2h-1.1ZM707 91h1.1v1.2h-1.1ZM710 91h1.1v1.2h-1.1ZM716 104h1.1v1.2h-1.1ZM739 86h1.1v1.2h-1.1ZM736 98h1.1v1.2h-1.1ZM739 98h1.1v1.2h-1.1ZM739 102h1.1v1.2h-1.1ZM745 90h1.1v1.2h-1.1ZM751 90h1.1v1.2h-1.1ZM751 94h1.1v1.2h-1.1ZM748 98h1.1v1.2h-1.1ZM745 102h1.1v1.2h-1.1ZM751 102h1.1v1.2h-1.1ZM745 106h1.1v1.2h-1.1ZM759 95h1.1v1.2h-1.1ZM768 95h1.1v1.2h-1.1ZM768 107h1.1v1.2h-1.1ZM771 107h1.1v1.2h-1.1ZM779 95h1.1v1.2h-1.1ZM799 95h1.1v1.2h-1.1ZM799 99h1.1v1.2h-1.1ZM799 107h1.1v1.2h-1.1ZM140 130h1.6v1.6h-1.6ZM330 132h1.6v1.6h-1.6ZM360 128h1.6v1.6h-1.6ZM880 130h1.6v1.6h-1.6ZM905 126h1.6v1.6h-1.6ZM1040 131h1.6v1.6h-1.6ZM470 128h1.6v1.6h-1.6ZM560 131h1.6v1.6h-1.6Z",
} as const;

/** Birds in a loose V: [x, y, wing-beat delay in ms]. */
const FLOCK_A: Array<[number, number, number]> = [[0, 0, 0], [-9, 4, 120], [-17, 7, 260], [-8, -4, 60], [-15, -7, 200]];
const FLOCK_B: Array<[number, number, number]> = [[0, 0, 90], [-7, 3, 0], [-13, -2, 180]];
/** The windows in four sets that light and dim out of step, so the city flickers like a real one at night. */
const WINDOW_SETS = (() => {
  const rects = SCENERY.windows.split("Z").filter(Boolean).map(r => `${r.replace("h1.1v1.2h-1.1", "h1.6v1.8h-1.6")}Z`);
  return [0, 1, 2, 3].map(k => rects.filter((_, i) => (i * 3 + Math.floor(i / 4)) % 4 === k).join(""));
})();
function WindowGroups() {
  return <g className="sc-wins">{WINDOW_SETS.map((d, k) => <path key={k} className={`sc-win sc-win-${k}`} d={d} />)}</g>;
}

export default function Scenery({ className, animated = false, view = "0 0 1200 200" }: { className?: string; animated?: boolean; /** viewBox: which part of the panorama to show. */ view?: string }) {
  const clip = `sc-clip-${useId().replace(/:/g, "")}`;
  return <svg className={`sc-scenery${className ? ` ${className}` : ""}`} data-animated={animated || undefined} viewBox={view} preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
    <path className="sc-far2" d={SCENERY.far2} />
    <path className="sc-far" d={SCENERY.far} />
    <clipPath id={clip}><path d={SCENERY.far} /></clipPath>
    <path className="sc-caps" d={SCENERY.caps} clipPath={`url(#${clip})`} />
    <path className="sc-mid" d={SCENERY.mid} />
    <path className="sc-city" d={`${SCENERY.city} ${SCENERY.tower}`} />
    {animated ? <WindowGroups /> : <path className="sc-win" d={SCENERY.windows} />}
    {animated && <circle className="sc-halo" cx="500" cy="42" r="4" />}
    <circle className="sc-beacon" cx="500" cy="42" r="1.1" />
    {animated && <>
      {/* Night: red aircraft-warning lights on the two tallest towers, and a plane's blinking light crossing high up. */}
      <circle className="sc-red sc-red-a" cx="692.5" cy="81.6" r="1.2" /><circle className="sc-red sc-red-b" cx="739" cy="81.6" r="1.2" />
      <g className="sc-plane"><circle r="1" className="sc-plane-w" /><circle r="1" cx="-3" className="sc-plane-r" /></g>
      {/* Day and evening: two flocks crossing every so often, wings beating (2026-11-30, user: "birds flying often"). */}
      <g className="sc-flock sc-flock-a">{FLOCK_A.map(([x, y, d], i) => <g key={i} transform={`translate(${x} ${y})`}><path className="sc-bird" style={{ animationDelay: `${d}ms` }} d="M-4 0q2-2.6 4 0q2-2.6 4 0" /></g>)}</g>
      <g className="sc-flock sc-flock-b">{FLOCK_B.map(([x, y, d], i) => <g key={i} transform={`translate(${x} ${y})`}><path className="sc-bird" style={{ animationDelay: `${d}ms` }} d="M-3 0q1.5-2 3 0q1.5-2 3 0" /></g>)}</g>
    </>}
    <path className="sc-near" d={`${SCENERY.near} ${SCENERY.trees}`} />
  </svg>;
}
