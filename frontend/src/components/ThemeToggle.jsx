
import { Sun, Moon, Monitor } from "lucide-react";
import { useTheme } from "../context/theme-context";

const themeOptions = [
  {
    value: "light",
    label: "Light",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Dark",
    icon: Moon,
  },
  {
    value: "system",
    label: "System",
    icon: Monitor,
  },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="Appearance settings"
      className="
        inline-flex shrink-0 items-center gap-1
        rounded-app-lg border border-app-border
        bg-app-surface p-1
        shadow-app-sm
      "
    >
      {themeOptions.map((option) => {
        const Icon = option.icon;
        const isActive = theme === option.value;

        return (
          <button
            key={option.value}
            type="button"
            onClick={() => setTheme(option.value)}
            aria-label={`${option.label} theme`}
            aria-pressed={isActive}
            title={`${option.label} theme`}
            className={`
              inline-flex items-center justify-center
              gap-1.5 rounded-app-md
              min-h-10 px-2.5 py-2
              text-xs font-medium
              transition-colors duration-200
              ${
                isActive
                  ? "bg-app-primary text-app-on-primary"
                  : "text-app-subtext hover:bg-app-hover hover:text-app-text"
              }
            `}
          >
            <Icon
              size={16}
              strokeWidth={2}
              aria-hidden="true"
            />

            <span className="hidden sm:inline">
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
