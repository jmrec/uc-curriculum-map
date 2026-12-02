import { defineConfig } from 'wxt';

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
    action: { default_title: 'Curriculum Map' },
  },
});
