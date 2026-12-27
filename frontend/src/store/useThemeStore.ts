import { create } from "zustand";
import {
  DEFAULT_THEME,
  THEMES,
  isDarkTheme,
  type ThemeName,
} from "../constants/themes.ts";

const STORAGE_KEY = "preferred-theme";
const VALID_THEME_NAMES = new Set<string>(THEMES.map((t) => t.name));

function isThemeName(value: string): value is ThemeName {
  return VALID_THEME_NAMES.has(value);
}

function getInitialTheme(): ThemeName {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved && isThemeName(saved) ? saved : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export interface ThemeStoreState {
  theme: ThemeName;
  setTheme: (theme: ThemeName | (string & {})) => void;
}

export const useThemeStore = create<ThemeStoreState>((set) => ({
  theme: getInitialTheme(),
  setTheme: (theme) => {
    if (!isThemeName(theme)) return;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        // Ignore storage quota / private mode failures
      }
      document.documentElement.setAttribute("data-theme", theme);
      document.documentElement.style.colorScheme = isDarkTheme(theme)
        ? "dark"
        : "light";
    }
    set({ theme });
  },
}));
