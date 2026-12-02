export function wireSendLink(button: HTMLButtonElement, field: HTMLInputElement, status: HTMLElement, url: string): void {
  const label = button.textContent?.trim() ?? '';
  let reset: ReturnType<typeof setTimeout> | undefined;

  const confirm = (text: string) => {
    button.textContent = text;
    status.textContent = text;
    clearTimeout(reset);
    reset = setTimeout(() => (button.textContent = label), 4000);
  };

  button.addEventListener('click', async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Curriculum Map for UC Student Portal', url });
        confirm('Link sent');
        return;
      }
      await navigator.clipboard.writeText(url);
      confirm('Link copied');
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      field.value = url;
      field.hidden = false;
      field.select();
      status.textContent = 'Copy the link from the field that just appeared.';
    }
  });
}
