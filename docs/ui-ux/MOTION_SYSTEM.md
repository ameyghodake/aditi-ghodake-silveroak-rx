# Motion

| Pattern | Duration | Where |
|---|---|---|
| Hover, focus, press | 160ms | Buttons, inputs, chips, rows |
| View entrance (fade and 8px rise) | 240ms | Prescription tabs, equipment sections, alerts |
| Dialog pop | 260–280ms | Sign-in, lock, attendance correction |
| Drawer slide | 300ms | Equipment |
| Kiosk confirmation | 260ms | Attendance |

Public-site scroll reveals already existed and were left alone. No animation library was added. Safety warnings and errors in equipment are not animated. The printable prescription is not animated.

`prefers-reduced-motion` reduces animation and transition time to near zero (`css/tokens.css`).

Print rule: animations must be disabled in `@media print`. A screen-only entrance animation caused a blank printed page during this work, because switching media restarted an older animation from transparent. A test now covers it.
