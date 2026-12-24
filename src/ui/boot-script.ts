/*
 * Shared by the boot screen (a client component) and the root layout (a server
 * component). It lives outside the "use client" file because a server
 * component importing a plain value from one receives a client reference, not
 * the value.
 */

/** sessionStorage key: this tab has already shown the opening screen. */
export const BOOT_KEY = "wz-booted";

/** Inline <head> script: a tab that already booted is marked before first paint (globals.css hides the screen). */
export const bootScript = `(function(){try{if(sessionStorage.getItem("${BOOT_KEY}"))document.documentElement.setAttribute("data-booted","1");}catch(e){}})();`;
