# Sokkai · Your day, in pictures

Interactive design prototype for Sokkai, a female wellness app for every life stage (cycle, pregnancy, menopause) with Kai, an AI companion.

**Live site:** https://appdev-kodxsystem.github.io/sokkai-design-today-in-pictures/

- `index.html`: both home options side by side in phone frames
- `today.html`: Option A, Today home (interactive, phone and tablet)
- `week.html`: Option B, Week home (interactive, phone and tablet)
- `screens.html`: all 10 static design screens
- `js/runtime.js`: a small renderer that drives the prototypes (state, templates, events), patching the page with [morphdom](https://github.com/patrick-steele-idem/morphdom) (MIT, see `js/morphdom-LICENSE.txt`)

Static site, no build step. To run locally: `python3 -m http.server` in this folder, then open http://localhost:8000.
