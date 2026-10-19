import vinext from 'vinext';
import { vinextNavigationCompat } from './scripts/vinext-navigation-compat.mjs';
import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
// Direct Workers build: no Sites publishing metadata or local mock-auth plugin.
export default defineConfig({
  server: { host: '127.0.0.1', watch: { useFsEvents: false, usePolling: true } },
  plugins: [vinextNavigationCompat(), vinext(), cloudflare({ viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] }, inspectorPort: false, persistState: { path: '.sites-runtime/trial-local-d1' } })],
});
