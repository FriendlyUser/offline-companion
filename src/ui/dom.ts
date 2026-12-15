export function esc(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function qs<T extends Element = Element>(root: ParentNode, sel: string): T | null {
  return root.querySelector(sel) as T | null;
}

export function qsAll<T extends Element = Element>(root: ParentNode, sel: string): T[] {
  return [...root.querySelectorAll(sel)] as T[];
}

export function val(root: ParentNode, sel: string): string {
  const el = qs<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(root, sel);
  return el ? el.value : '';
}

/** Deterministic pastel-ish hue for tags/habit marks from a string seed. */
export function hueFor(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360;
  return h;
}