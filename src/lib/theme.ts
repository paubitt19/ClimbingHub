/** Light, dark or whatever the phone uses. Kept in localStorage so index.html can read it before the first paint. */
export type Theme = 'light' | 'dark' | 'system';
const apply = () => (window as any).applyTheme?.();
export const getTheme = (): Theme => { try { const t = localStorage.getItem('theme'); return t === 'light' || t === 'dark' ? t : 'system'; } catch { return 'system'; } };
export function setTheme(t: Theme) { try { if (t === 'system') localStorage.removeItem('theme'); else localStorage.setItem('theme', t); } catch { /* applies until the app closes */ } apply(); }
export function watchTheme() { matchMedia('(prefers-color-scheme: light)').addEventListener('change', apply); document.addEventListener('visibilitychange', apply); }
