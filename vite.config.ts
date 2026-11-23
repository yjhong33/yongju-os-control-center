import vinext from 'vinext';
import { vinextNavigationCompat } from './scripts/vinext-navigation-compat.mjs';
import { defineConfig, type Plugin } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Friends' build (`APP_EDITION=friends`): modules holding the owner's own surveys (LAM onboarding, patent case)
// the generated development history and the first experiment's decision title
// are swapped for empty stand-ins with the same exports, so that data is not in any bundle of that build.
const FRIENDS = process.env.APP_EDITION === 'friends';
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const FRIENDS_STANDINS = new Map([
  ['lib/projects/lam-onboarding-snapshot.mjs', 'lib/editions/friends/lam-onboarding-snapshot.mjs'],
  ['lib/projects/patent-snapshot.mjs', 'lib/editions/friends/patent-snapshot.mjs'],
  ['lib/projects/dev-history.generated.json', 'lib/editions/friends/dev-history.generated.json'],
  ['lib/personal-os/experiment-content.mjs', 'lib/editions/friends/experiment-content.mjs'],
].map(([from, to]) => [path.join(ROOT, from), path.join(ROOT, to)]));
function friendsDataStandIns(): Plugin {
  return {
    name: 'friends-data-stand-ins',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!FRIENDS || !/(lam-onboarding-snapshot|patent-snapshot|dev-history\.generated|experiment-content)/.test(source)) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      return (resolved && FRIENDS_STANDINS.get(resolved.id.split('?')[0])) ?? null;
    },
  };
}
// Direct Workers build: no Sites publishing metadata or local mock-auth plugin.
export default defineConfig({
  // Friends' build only: `APP_EDITION=friends pnpm build`. Anything else keeps the personal build (lib/app-edition.mjs).
  define: { __APP_EDITION__: JSON.stringify(FRIENDS ? 'friends' : 'personal') },
  server: { host: '127.0.0.1', watch: { useFsEvents: false, usePolling: true } },
  plugins: [friendsDataStandIns(), vinextNavigationCompat(), vinext(), cloudflare({ viteEnvironment: { name: 'rsc', childEnvironments: ['ssr'] }, inspectorPort: false, persistState: { path: '.sites-runtime/trial-local-d1' } })],
});
