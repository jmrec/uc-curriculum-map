export function showToast(message: string, kind: 'ok' | 'error' = 'ok'): void {
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'closed' });
  const box = document.createElement('div');
  box.textContent = message;
  box.setAttribute('role', 'status');
  Object.assign(box.style, {
    position: 'fixed',
    right: '16px',
    bottom: '16px',
    zIndex: '2147483647',
    maxWidth: '320px',
    padding: '10px 14px',
    borderRadius: '8px',
    font: '13px/1.4 system-ui, sans-serif',
    color: '#fff',
    background: kind === 'ok' ? '#1f5f7a' : '#a33',
    boxShadow: '0 4px 16px rgba(0,0,0,.25)',
    transition: 'opacity .3s',
  } satisfies Partial<CSSStyleDeclaration>);
  root.append(box);
  document.body.append(host);
  setTimeout(() => (box.style.opacity = '0'), 5000);
  setTimeout(() => host.remove(), 5400);
}
