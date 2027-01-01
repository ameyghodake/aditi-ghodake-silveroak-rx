# Visual audit (1 January 2027)

Method: Playwright screenshots of all four workspaces with synthetic data and a mocked backend, before and after, at 1280 and 375 px, with spot checks at 768 px.

| Workspace | Finding before | Change |
|---|---|---|
| Public | Headline accent rendered at 13px (CSS selector grouped with the description) | Restored as a headline line |
| Public | Labels and body text 6–11px | Readable sizes; illegible decorative text hidden |
| Public | Stacked Directions/Call buttons about 205px tall on phones | Natural height |
| Public | No quick contact on phones | Call / Directions / WhatsApp bar after the hero |
| Prescription | Medicine name truncated | Name gets its own row |
| Prescription | Preview scrolled out of view | Stays in view at 1100px and wider |
| Prescription | Phone: patient and history actions off screen | Rows become stacked cards |
| Prescription | Phone: Reports scrolled sideways with data | Contained |
| Prescription | Closed WhatsApp dialog still focusable and announced | Hidden when closed |
| Attendance | Phone navigation clipped; worked hours hidden on narrow phones | Five-column navigation; hours shown |
| Attendance | Kiosk used a dropdown, no clock, small confirmation | Name tiles, clock, prominent confirmation |
| Equipment | "Overdue" and "Due soon" styled like healthy states | Red and amber tones, text labels kept |
| Equipment | Logo in default link colour; raw JSON in activity log | Fixed |
| Equipment | Urgent items looked like others | Rules on counts and action queue |

Not captured as screenshots: every error state, date pickers, print previews other than prescription and QR label, equipment document upload, camera scanner.
