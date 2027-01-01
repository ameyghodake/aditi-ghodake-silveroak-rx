# Design system notes

Existing identity kept: Spectral headings, Open Sans body, existing logos and icons, and each workspace's own palette (website navy and green, prescription deep green, attendance deep ocean, equipment forest green).

Shared tokens: `css/tokens.css` (durations, easing, radii, shadows, 44px touch size). The prescription runtime links it; React entries import `src/styles/tokens.css`, which imports it. Do not import `css/tokens.css` from TypeScript: the dev server resolves it to the `public/` copy and the page fails to load.

Refinement layers, loaded after existing styles: `css/refinement.css`, `src/styles/site-refinement.css`, `attendance-refinement.css`, `equipment-refinement.css`.

Status tones: red for overdue, critical, out of service, failed; amber for due soon, pending, in progress. Every status also has a text label.

Debt: the layers override older rules, sometimes with `!important`. Colours remain hard-coded across older stylesheets. Consolidating them is a separate task that needs its own visual review.
