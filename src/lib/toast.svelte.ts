// Small transient messages at the top of the screen.

export const toasts = $state<{ id: number; text: string }[]>([]);
let seq = 0;

export function toast(text: string, ms = 3200): void {
  const id = ++seq;
  toasts.push({ id, text });
  setTimeout(() => {
    const i = toasts.findIndex((t) => t.id === id);
    if (i >= 0) toasts.splice(i, 1);
  }, ms);
}
