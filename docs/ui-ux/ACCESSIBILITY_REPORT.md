# Accessibility

Automated axe checks (WCAG 2.2 AA rules) on the swept screens at 375 and 1280px. Fixed: unlabelled medicine fields, unnamed chart columns, low-contrast text, hidden-but-focusable dialog. Added: keyboard handling for equipment drawers (focus in, trapped, Escape with confirmation on the form, focus restored); current-section indication on the website.

Remaining flag: the faint decorative card numerals on the homepage, which are `aria-hidden`.

Not done: screen-reader testing, a full manual keyboard pass, zoom/reflow testing at 200–400%. Passing axe is not a conformance claim.
