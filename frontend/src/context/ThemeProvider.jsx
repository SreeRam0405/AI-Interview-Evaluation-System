
import {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useSyncExternalStore,
} from "react";

import { ThemeContext } from "./theme-context";

import {
  DARK_MODE_QUERY,
  getSavedTheme,
  getSystemTheme,
  isValidTheme,
  saveTheme,
  applyTheme,
} from "./theme-utils";

// Subscribe to operating system theme changes
function subscribeToSystemTheme(callback) {
  const mediaQuery = window.matchMedia(DARK_MODE_QUERY);

  mediaQuery.addEventListener("change", callback);

  return () => {
    mediaQuery.removeEventListener("change", callback);
  };
}

export function ThemeProvider({ children }) {
  // Load the user's saved preference
  const [theme, setThemePreference] = useState(getSavedTheme);

  // Track the operating system's current theme
  const systemTheme = useSyncExternalStore(
    subscribeToSystemTheme,
    getSystemTheme
  );

  // Determine the actual theme to display
  const resolvedTheme =
    theme === "system" ? systemTheme : theme;

  // Apply the theme before the browser paints
  useLayoutEffect(() => {
    applyTheme(resolvedTheme);
  }, [resolvedTheme]);

  // Save the user's preference
  useEffect(() => {
    saveTheme(theme);
  }, [theme]);

  // Change the selected theme safely
  const setTheme = useCallback((newTheme) => {
    if (isValidTheme(newTheme)) {
      setThemePreference(newTheme);
    }
  }, []);

  // Make theme information available to components
  const value = {
    theme,
    resolvedTheme,
    systemTheme,
    setTheme,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}
