import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'dev.thirtydays.app',
  appName: '30 Days',
  webDir: 'www',
  // Always bundled. Never point the privileged WebView at a remote server.
  backgroundColor: '#101b20',
  ios: { contentInset: 'never', preferredContentMode: 'mobile' },
};
export default config;
