# UI/UX audit

Existing language, kept: deep navy `#0c232f` and clinic greens, Spectral headings with Open Sans body, pill buttons, cream surfaces, restrained motion with reduced-motion support, SVG sprite icons.

Measured: no horizontal overflow at 320–1920 px on the entry states of all four workspaces and the five prescription tabs. Owner dashboards were covered by the existing mocked tests, not by this sweep.

Changed: public-site text contrast; clearer kiosk offline state; confirmations for allergy conflicts and tablet disconnect.

Open: colours are hard-coded across many stylesheets with `!important` overrides and inline styles (consolidate into tokens in a separate, visually reviewed change); several public-site labels are 8–10 px; decorative `aria-hidden` card numerals remain faint by design; no manual keyboard or screen-reader pass was done.
