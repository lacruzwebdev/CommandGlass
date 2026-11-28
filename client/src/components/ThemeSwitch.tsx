import { useLang } from '../lang.tsx';
import { THEMES, type ManufacturerTheme, type ThemePreference } from '../theme.ts';

export function ThemeSwitch({ preference, theme, onThemeChange }: {
  preference: ThemePreference;
  theme: ManufacturerTheme;
  onThemeChange: (value: string) => void;
}) {
  const { t } = useLang();
  const label = t('Tema de fabricante', 'Manufacturer theme');
  return (
    <label className="theme-switch">
      <span className="sr-only">{label}</span>
      <select aria-label={label} value={preference} onChange={(event) => onThemeChange(event.target.value)}>
        {Object.entries(THEMES).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
        <option value="Auto">{preference === 'Auto' ? `Auto · ${theme}` : 'Auto'}</option>
      </select>
    </label>
  );
}
