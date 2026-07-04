/** Bot/spam protection payload for auth API requests. */
export function buildAuthSecurityPayload(formLoadedAt, honeypot = "") {
  return {
    _formLoadedAt: formLoadedAt,
    _honeypot: honeypot,
  };
}

/** Props for a hidden honeypot field — bots often fill visible-looking traps. */
export function honeypotFieldProps(value, onChange) {
  return {
    tabIndex: -1,
    autoComplete: "off",
    "aria-hidden": true,
    value,
    onChange,
    name: "website",
  };
}

export const HONEYPOT_CLASS =
  "absolute left-[-9999px] w-px h-px overflow-hidden opacity-0 pointer-events-none";
