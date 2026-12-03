# Habit detail typography and spacing

Status: Ready

Owner: restore the earlier smaller habit title, reduce marked gauge-to-index and forecast-to-chart blank spaces; increase the two gaps between habit index, stage and stage explanation by 20%.

Scope: restore only habit detail title to historical 22px/28px. Keep gauge SVG, metric size and stage typography unchanged. Reclaim 12px of outer gauge whitespace using its empty lower canvas and flex gap; increase the existing 2px paragraph gaps to 2.4px. Reclaim chart-caption whitespace only within unused upper chart canvas; retain safer spacing when real or forecast values exceed 80. Never change scores, dates, guides, forecast meaning or navigation. Integrate pending Large first-viewport correction from the companion Ready task.

Validation: focused synthetic low/high-index browser geometry in ko/en at 320/390/430/1440 and Large; same title scale, exact paragraph gap ratio, nonoverlapping arc/label and caption/paint, actual and forecast paths remain intact. Required project validation, TypeScript, production build, three UI audits, existing first-viewport check. Deploy only existing personal Worker via fast-forward mobile branch; verify exact activation and private access. Friends excluded.
