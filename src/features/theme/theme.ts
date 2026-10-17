export type Theme = "light" | "dark" | "system";

export const THEME_KEY = "wz-theme";
export const themes: Theme[] = ["light", "dark", "system"];

export const isTheme = (value: unknown): value is Theme => themes.includes(value as Theme);

/**
 * Runs in <head> before first paint, so the page never flashes the wrong theme.
 * Kept dependency-free: it is inlined as a string.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t="system";var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Puts the `dark` class on <html> (what Tailwind and the .dark tokens read).
 * Transitions are switched off for one frame so buttons, inputs and table rows
 * with their own colour transitions change at the same instant as everything else.
 */
export function applyTheme(dark: boolean) {
  const root = document.documentElement;
  if (root.classList.contains("dark") === dark) return;
  root.classList.add("wz-no-transition");
  root.classList.toggle("dark", dark);
  void root.offsetHeight; // commit the new styles while transitions are off
  window.requestAnimationFrame(() => root.classList.remove("wz-no-transition"));
}
