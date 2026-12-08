import { create } from 'zustand';

const KEY = 'tms.theme';

/** Light or dark. index.html applies the saved choice before the first paint; this keeps it in sync. */
export const useTheme = create<{ dark: boolean; toggle: () => void }>((set, get) => ({
  dark: document.documentElement.classList.contains('dark'),
  toggle() {
    const dark = !get().dark;
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem(KEY, dark ? 'dark' : 'light');
    } catch {
      /* storage blocked: the choice lasts for this visit */
    }
    set({ dark });
  },
}));
