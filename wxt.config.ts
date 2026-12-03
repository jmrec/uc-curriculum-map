import { defineConfig } from 'wxt';
import { PORTAL_ORIGIN } from './src/lib/portal';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ build: { modulePreload: { polyfill: false } } }),
  manifest: {
    name: 'Curriculum Map for UC Student Portal',
    short_name: 'Curriculum Map',
    description:
      'See which subjects hold up your graduation at UC, what failing one costs, and how to get back on track.',
    permissions: ['storage'],
    host_permissions: [`${PORTAL_ORIGIN}/*`],
    action: { default_title: 'Curriculum Map' },
  },
});
