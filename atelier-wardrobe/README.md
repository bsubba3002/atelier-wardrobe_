# Atelier Wardrobe
Wardrobe planner and resale demo. Selling, buying and social posting are **simulated** (no real money or accounts).

## Run
- Quickest: open `index.html` in a browser.
- Or: `npm start` and visit http://localhost:3000

## Login and Google Drive sync
Optional. Add a Google Client ID in `src/js/config.js` (guide: `docs/GOOGLE-SETUP.md`). Users then sign in with Google and their wardrobe is saved to their own Drive. Without an ID the app runs as before. Login needs `npm start` or a hosted URL, not a double-clicked file.

## Test
`npm install && npx playwright install chromium && npm test` (runs layout and login/sync checks)

## Structure
- `index.html` page shell
- `src/css/styles.css` styles (responsive: phone, tablet, laptop)
- `src/js/logic.js` outfit, scoring, listing and social logic
- `src/js/app.js` state, storage and views
- `src/js/config.js` Google Client ID
- `src/js/cloud.js` Google login and Drive sync
- `src/js/mobile-nav.js` phone menu
- `tests/` Playwright checks
- `docs/` features and tech stack
- `legacy/template.html` original template

Data lives only in your browser. Use Profiles, then Backup, to export it.
