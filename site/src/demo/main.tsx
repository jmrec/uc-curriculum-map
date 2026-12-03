import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/entrypoints/app/App';
import '@/entrypoints/app/style.css';
import { applyCachedTheme } from '@/entrypoints/app/theme';
import { hasDemoData, resetDemoData } from './browser';
import { buildSeed } from './seed';

if (!hasDemoData()) resetDemoData({ ...buildSeed() });

document.getElementById('demo-reset')?.addEventListener('click', () => {
  resetDemoData({ ...buildSeed() });
  location.reload();
});

applyCachedTheme();

const embedded = document.documentElement.classList.contains('embedded');
const narrow = matchMedia(embedded ? '(max-width: 30rem)' : '(max-width: 40rem)').matches;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App initialView={narrow ? 'overview' : 'graph'} />
  </StrictMode>,
);
