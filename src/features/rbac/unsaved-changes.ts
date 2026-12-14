"use client";

import { useEffect, useRef } from "react";

export const UNSAVED_PROMPT = "You have unsaved changes. Leave without saving?";

/**
 * Warns before leaving with unsaved changes:
 *  - closing or reloading the tab (beforeunload);
 *  - following any in-app link (a capture-phase click on an <a>, which runs
 *    before Next's <Link> handler, so cancelling it stops the client-side
 *    navigation too).
 * The browser's Back button is not intercepted: the App Router offers no hook
 * for it, and a popstate trap would fight the router's own history.
 */
export function useUnsavedChanges(dirty: boolean) {
  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      // legacy browsers need returnValue set to show the prompt
      event.returnValue = "";
    };
    const onClick = (event: MouseEvent) => {
      if (!dirtyRef.current || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      if (window.confirm(UNSAVED_PROMPT)) {
        dirtyRef.current = false;
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  /** Ask before an in-app navigation the page starts itself (router.push). */
  return (): boolean => !dirtyRef.current || window.confirm(UNSAVED_PROMPT);
}
