import { writable } from 'svelte/store';

export type ThemePref = 'system' | 'light' | 'dark';
const KEY = 'vb-theme';

function read(): ThemePref {
  if (typeof window === 'undefined') return 'system';
  try {
    const v = window.localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

function resolve(pref: ThemePref): 'light' | 'dark' {
  if (pref !== 'system') return pref;
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function apply(pref: ThemePref) {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', resolve(pref));
}

export const themePref = writable<ThemePref>(read());

if (typeof window !== 'undefined') {
  themePref.subscribe((p) => {
    try { localStorage.setItem(KEY, p); } catch { /* private mode */ }
    apply(p);
  });

  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    let cur: ThemePref = 'system';
    const u = themePref.subscribe((v) => (cur = v));
    u();
    if (cur === 'system') apply('system');
  });
}
