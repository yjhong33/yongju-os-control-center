/** @param {{ appName: string }} config */
export function buildWebManifest(config) {
  return {
    name: config.appName,
    short_name: config.appName.length > 12 ? config.appName.slice(0, 12) : config.appName,
    description: "오늘 할 일, 목표, 메모와 학습 기록을 한곳에서 이어 가는 개인 기록 앱.",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#07101f",
    theme_color: "#07101f",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

/**
 * Digital Asset Links statement that lets the Android (TWA) app open this site
 * full-screen without a browser bar. Empty when the app is not configured yet.
 * @param {{ packageName?: string, fingerprints?: string }} input
 */
export function buildAssetLinks({ packageName, fingerprints }) {
  const pkg = packageName?.trim();
  const prints = (fingerprints ?? "").split(/[\s,]+/).map((value) => value.trim().toUpperCase()).filter((value) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(value));
  if (!pkg || !/^[a-zA-Z][\w]*(\.[a-zA-Z][\w]*)+$/.test(pkg) || !prints.length) return [];
  return [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: pkg, sha256_cert_fingerprints: prints } }];
}
