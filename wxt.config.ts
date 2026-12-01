import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ build: { modulePreload: { polyfill: false } } }),
  manifest: {
    name: 'Curriculum Map for UC Student Portal',
    short_name: 'Curriculum Map',
    description:
      'See your curriculum as a prerequisite map, the longest chain, and your projected graduation term on the UC student portal.',
    permissions: ['storage'],
    action: { default_title: 'Curriculum Map' },
  },
});
