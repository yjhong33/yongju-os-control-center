/** The web build has no native dependencies or privileged bridge. */
export type NativeBridge = {
  exportRecords: (json: string, filename: string) => Promise<void>;
  openWebAccount: () => Promise<void>;
  reminder: () => Promise<string | null>;
  setReminder: (time: string | null, english: boolean) => Promise<void>;
};
declare global { interface Window { culioNative?: NativeBridge } }
export const isNativeApp = () => typeof document !== 'undefined' && document.documentElement.dataset.runtime === 'native';
export async function nativeBridge(): Promise<NativeBridge> {
  if (window.culioNative) return window.culioNative;
  return new Promise((resolve, reject) => {
    const finish = () => { if (window.culioNative) { cleanup(); resolve(window.culioNative); } };
    const timer = setTimeout(() => { cleanup(); reject(new Error('native_unavailable')); }, 5000);
    const cleanup = () => { clearTimeout(timer); window.removeEventListener('culio-native-ready', finish); };
    window.addEventListener('culio-native-ready', finish); finish();
  });
}
