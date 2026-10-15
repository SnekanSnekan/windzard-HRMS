export type Theme = "light" | "dark" | "system";

export const THEME_KEY = "wz-theme";
export const themes: Theme[] = ["light", "dark", "system"];

export const isTheme = (value: unknown): value is Theme => themes.includes(value as Theme);

/**
 * Runs in <head> before first paint, so the page never flashes the wrong theme.
 * Kept dependency-free: it is inlined as a string.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t="system";var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;
