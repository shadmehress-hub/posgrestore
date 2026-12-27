export const THEMES = [
  { name: "forest", label: "Forest" },
  { name: "light", label: "Light" },
  { name: "dark", label: "Dark" },
  { name: "pastel", label: "Pastel" },
  { name: "retro", label: "Retro" },
  { name: "coffee", label: "Coffee" },
  { name: "cyberpunk", label: "Cyberpunk" },
  { name: "synthwave", label: "Synthwave" },
  { name: "luxury", label: "Luxury" },
  { name: "autumn", label: "Autumn" },
  { name: "valentine", label: "Valentine" },
  { name: "aqua", label: "Aqua" },
  { name: "business", label: "Business" },
  { name: "night", label: "Night" },
  { name: "dracula", label: "Dracula" },
] as const;

export type ThemeOption = (typeof THEMES)[number];
export type ThemeName = ThemeOption["name"];

export const DEFAULT_THEME: ThemeName = "forest";

const DARK_THEMES = new Set<ThemeName>([
  "forest",
  "dark",
  "coffee",
  "synthwave",
  "luxury",
  "business",
  "night",
  "dracula",
]);

export function isDarkTheme(theme: ThemeName): boolean {
  return DARK_THEMES.has(theme);
}
