(() => {
  const VALID_THEMES = new Set([
    "forest",
    "light",
    "dark",
    "pastel",
    "retro",
    "coffee",
    "cyberpunk",
    "synthwave",
    "luxury",
    "autumn",
    "valentine",
    "aqua",
    "business",
    "night",
    "dracula",
  ]);
  const DARK_THEMES = new Set([
    "forest",
    "dark",
    "coffee",
    "synthwave",
    "luxury",
    "business",
    "night",
    "dracula",
  ]);

  try {
    const saved = window.localStorage.getItem("preferred-theme");
    const theme = saved && VALID_THEMES.has(saved) ? saved : "forest";
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.colorScheme = DARK_THEMES.has(theme)
      ? "dark"
      : "light";
  } catch {
    document.documentElement.setAttribute("data-theme", "forest");
    document.documentElement.style.colorScheme = "dark";
  }
})();
