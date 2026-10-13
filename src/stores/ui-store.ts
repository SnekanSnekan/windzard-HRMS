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
  openMobileNav: () => set({ isMobileNavOpen: true }),
  closeMobileNav: () => set({ isMobileNavOpen: false, isPanelOpen: false }),
}));
