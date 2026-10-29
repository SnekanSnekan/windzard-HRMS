import { create } from "zustand";

type UIStore = {
  /** Navigation panel next to the icon rail (closed by default). */
  isPanelOpen: boolean;
  /** Group the panel was opened for; it is expanded and highlighted. */
  activeGroup: string | null;
  /** Mobile: rail + panel drawer. */
  isMobileNavOpen: boolean;
  /** Rail click: open the panel on a group, or close it when that group is already open. */
  toggleGroup: (group: string) => void;
  togglePanel: () => void;
  closePanel: () => void;
  openMobileNav: () => void;
  closeMobileNav: () => void;
};

export const useUIStore = create<UIStore>((set) => ({
  isPanelOpen: false,
  activeGroup: null,
  isMobileNavOpen: false,
  toggleGroup: (group) =>
    set((state) =>
      state.isPanelOpen && state.activeGroup === group
        ? { isPanelOpen: false }
        : { isPanelOpen: true, activeGroup: group }
    ),
  togglePanel: () => set((state) => ({ isPanelOpen: !state.isPanelOpen, activeGroup: null })),
  closePanel: () => set({ isPanelOpen: false }),
  /*
   * `activeGroup: null` is the point of this, not a tidy-up.
   *
   * NavPanel expands one group when the panel was opened FROM a rail icon, and
   * every group when it was opened from the menu button — it tells the two
   * apart by `activeGroup` being null. Opening the drawer did not clear it, so
   * after the first rail press the marker stayed set and the phone menu came
   * back with every group but that one collapsed: headings only, and no sign
   * of Users, Attendance, Leave Requests or Holidays underneath them.
   */
  openMobileNav: () => set({ isMobileNavOpen: true, activeGroup: null }),
  closeMobileNav: () => set({ isMobileNavOpen: false, isPanelOpen: false, activeGroup: null }),
}));
