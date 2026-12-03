import { defineConfig } from 'astro/config';
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from 'node:url';

import sitemap from '@astrojs/sitemap';

const extensionSrc = fileURLToPath(new URL('../src/', import.meta.url));

export default defineConfig({
  site: 'https://docs.jmrecondo.com',
  base: '/uc-curriculum-map',
  trailingSlash: 'always',

  vite: {
    plugins: [
      tailwindcss()
    ],
    resolve: {
      alias: [
        { find: /^@\//, replacement: extensionSrc },
        { find: 'wxt/browser', replacement: fileURLToPath(new URL('./src/demo/browser.ts', import.meta.url)) },
      ],
      dedupe: ['react', 'react-dom'],
    },
    oxc: {
      jsx: { runtime: 'automatic', importSource: 'react' },
    },
  },

  integrations: [sitemap()]
});