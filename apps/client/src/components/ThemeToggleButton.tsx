import { useTheme } from '../context/ThemeContext';

export function ThemeToggleButton() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-[#26242E] dark:text-slate-100 dark:hover:bg-[#312E3B]"
    >
      {theme === 'light' ? '🌙 Dark' : '☀ Light'}
    </button>
  );
}
