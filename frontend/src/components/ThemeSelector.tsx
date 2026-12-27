import { useEffect, useId, useRef, useState } from "react";
import { CheckIcon, PaletteIcon } from "lucide-react";
import { THEMES, type ThemeName } from "../constants/themes.ts";
import { useThemeStore } from "../store/useThemeStore.ts";

function ThemeSelector() {
  const { theme, setTheme } = useThemeStore();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        dropdownRef.current &&
        event.target instanceof Node &&
        !dropdownRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function handleSelectTheme(themeName: ThemeName) {
    setTheme(themeName);
    setIsOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div
      ref={dropdownRef}
      className={`dropdown dropdown-end ${isOpen ? "dropdown-open" : "dropdown-close"}`}
    >
      <button
        ref={triggerRef}
        type="button"
        className="btn btn-ghost btn-circle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        aria-label="Select theme"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <PaletteIcon className="size-5" aria-hidden="true" />
      </button>

      <div
        id={panelId}
        className="dropdown-content mt-2 w-60 max-h-72 overflow-y-auto rounded-2xl border border-base-content/10 bg-base-200/95 p-1.5 shadow-2xl backdrop-blur-lg"
      >
        <ul className="flex flex-col gap-1">
          {THEMES.map((themeOption) => {
            const isSelected = theme === themeOption.name;
            return (
              <li key={themeOption.name}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectTheme(themeOption.name)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    isSelected
                      ? "border-primary/30 bg-primary/15 font-semibold text-primary"
                      : "border-transparent hover:bg-base-content/5"
                  }`}
                >
                  <PaletteIcon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{themeOption.label}</span>

                  <span className="ml-auto flex items-center gap-2">
                    {isSelected && (
                      <CheckIcon className="size-4 shrink-0" aria-hidden="true" />
                    )}
                    <span
                      data-theme={themeOption.name}
                      aria-hidden="true"
                      className="flex items-center gap-1 rounded-full bg-base-100 px-1.5 py-1 ring-1 ring-base-content/15"
                    >
                      <span className="size-2 rounded-full bg-primary" />
                      <span className="size-2 rounded-full bg-secondary" />
                      <span className="size-2 rounded-full bg-accent" />
                      <span className="size-2 rounded-full bg-neutral" />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export default ThemeSelector;
