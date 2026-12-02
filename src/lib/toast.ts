export interface ToastAction {
  label: string;
  onClick: () => void;
}

export function showToast(message: string, kind: 'ok' | 'error' = 'ok', action?: ToastAction): void {
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'closed' });
  const box = document.createElement('div');
  box.setAttribute('role', 'status');
  Object.assign(box.style, {
    position: 'fixed',
    right: '16px',
    bottom: '16px',
    zIndex: '2147483647',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    maxWidth: '360px',
    padding: '10px 14px',
    borderRadius: '8px',
    font: '13px/1.4 system-ui, sans-serif',
    color: '#fff',
    background: kind === 'ok' ? '#1f5f7a' : '#a33',
    boxShadow: '0 4px 16px rgba(0,0,0,.25)',
    transition: 'opacity .3s',
  } satisfies Partial<CSSStyleDeclaration>);

  const text = document.createElement('span');
  text.textContent = message;
  box.append(text);

  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = action.label;
    Object.assign(button.style, {
      flex: 'none',
      padding: '6px 10px',
      border: '0',
      borderRadius: '6px',
      font: '600 13px/1.2 system-ui, sans-serif',
      color: '#1f5f7a',
      background: '#fff',
      cursor: 'pointer',
    } satisfies Partial<CSSStyleDeclaration>);
    button.addEventListener('click', () => {
      action.onClick();
      host.remove();
    });
    box.append(button);
  }

  root.append(box);
  document.body.append(host);

  let fadeTimer: ReturnType<typeof setTimeout>;
  let removeTimer: ReturnType<typeof setTimeout>;
  const scheduleHide = () => {
    fadeTimer = setTimeout(() => {
      box.style.opacity = '0';
      removeTimer = setTimeout(() => host.remove(), 400);
    }, action ? 8000 : 5000);
  };
  box.addEventListener('mouseenter', () => {
    clearTimeout(fadeTimer);
    clearTimeout(removeTimer);
    box.style.opacity = '1';
  });
  box.addEventListener('mouseleave', scheduleHide);
  scheduleHide();
}
