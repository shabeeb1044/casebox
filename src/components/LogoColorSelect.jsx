import { getColorHex } from "../constants/colorSwatch";
import { LOGO_COLOR } from "../constants/brand";

function ColorDot({ color, selected, onClick, isLogoColor }) {
  const hex = getColorHex(color);
  if (!hex) return null;

  const isLight = ["#f5f5f5", "#fffdd0", "#d4c4a8", "#c0c0c0"].includes(hex);

  return (
    <button
      type="button"
      onClick={onClick}
      title={isLogoColor ? `${color} (logo color)` : color}
      aria-pressed={selected}
      className={`relative w-9 h-9 rounded-full border-2 transition-all shrink-0 ${
        selected
          ? "border-brand scale-110 shadow-[0_0_12px_rgba(109,177,97,0.45)]"
          : isLight
            ? "border-white/25 hover:border-white/40"
            : "border-white/10 hover:border-white/25"
      }`}
      style={{ backgroundColor: hex }}
    >
      {isLogoColor && (
        <span
          className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-brand border border-white/30"
          aria-hidden
        />
      )}
    </button>
  );
}

/**
 * Visual color tag picker. Green maps to the CASEBOX logo color (#6DB161).
 */
export default function LogoColorSelect({
  label = "Colors",
  value = [],
  onChange,
  options = [],
  hint,
  testId,
}) {
  const selected = Array.isArray(value) ? value : [];
  const selectedLower = new Set(selected.map((c) => c.toLowerCase()));
  const logoColorName = options.find((c) => getColorHex(c)?.toLowerCase() === LOGO_COLOR) || "Green";

  const toggle = (color) => {
    const key = color.toLowerCase();
    if (selectedLower.has(key)) {
      onChange(selected.filter((c) => c.toLowerCase() !== key));
    } else {
      onChange([...selected, color]);
    }
  };

  if (!options.length) return null;

  return (
    <div data-testid={testId}>
      {label && <label className="text-xs text-white/50 block mb-2">{label}</label>}
      <div className="flex flex-wrap gap-2.5">
        {options.map((color) => (
          <ColorDot
            key={color}
            color={color}
            selected={selectedLower.has(color.toLowerCase())}
            onClick={() => toggle(color)}
            isLogoColor={color.toLowerCase() === logoColorName.toLowerCase()}
          />
        ))}
      </div>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {selected.map((color) => (
            <span
              key={color}
              className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand/15 border border-brand/30 text-white/80"
            >
              {color}
            </span>
          ))}
        </div>
      )}
      {hint && <p className="text-[11px] text-white/35 mt-1.5">{hint}</p>}
    </div>
  );
}
