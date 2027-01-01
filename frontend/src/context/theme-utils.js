
// Local storage key for saving the user's preference
export const THEME_STORAGE_KEY = "interview-ai-theme";

// Supported theme preferences
export const THEME_OPTIONS = ["light", "dark", "system"];

// Default preference
export const DEFAULT_THEME = "system";

// System dark mode media query
export const DARK_MODE_QUERY =
  "(prefers-color-scheme: dark)";

// Check whether a theme preference is valid
export function isValidTheme(theme) {
  return THEME_OPTIONS.includes(theme);
}

// Read the saved theme preference
export function getSavedTheme() {
  try {
    const savedTheme = localStorage.getItem(
      THEME_STORAGE_KEY
    );

    return isValidTheme(savedTheme)
      ? savedTheme
      : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

// Detect the operating system's current theme
export function getSystemTheme() {
  return window.matchMedia(DARK_MODE_QUERY).matches
    ? "dark"
    : "light";
}

// Convert a preference into an actual theme
export function resolveTheme(theme) {
  const preference = isValidTheme(theme)
    ? theme
    : DEFAULT_THEME;

  return preference === "system"
    ? getSystemTheme()
    : preference;
}

// Save the user's theme preference
export function saveTheme(theme) {
  if (!isValidTheme(theme)) return;

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Theme switching should still work
    // if localStorage is unavailable.
  }
}

// Apply the resolved theme to the HTML element
export function applyTheme(theme) {
  const resolvedTheme = resolveTheme(theme);

  document.documentElement.setAttribute(
    "data-theme",
    resolvedTheme
  );

  return resolvedTheme;
}
