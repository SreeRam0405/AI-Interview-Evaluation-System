import { Sun, Moon, Monitor } from "lucide-react";
import { useTheme } from "../context/theme-context";
const modes = [
  ["light", Sun],
  ["dark", Moon],
  ["system", Monitor],
];
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <div className="themes" role="group" aria-label="Appearance">
      {modes.map(([value, Icon]) => {
        const label = value[0].toUpperCase() + value.slice(1) + " theme";
        return (
          <button
            key={value}
            aria-label={label}
            title={label}
            type="button"
            aria-pressed={theme === value}
            onClick={() => setTheme(value)}
          >
            <Icon size={17} />
          </button>
        );
      })}
    </div>
  );
}
