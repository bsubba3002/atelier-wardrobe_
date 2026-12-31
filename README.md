# Atelier Wardrobe 4

A private wardrobe planner: photograph your clothes, get outfits, plan the week. Everything stays on the device.

## Open it
- **Computer:** double-click `dist/Atelier-Wardrobe.html`. Keep it in one place; moving it or changing browser can show an empty app.
- **Phone:** host the file on any https site (GitHub Pages, Netlify and Cloudflare Pages have free plans) and open the link. Phones often block the live camera and storage for files opened directly.
- **Developers:** `npm start`, then http://localhost:3000. `npm run build` makes the single file again.

## Accounts and privacy
- Each person creates a username and password. Their data and photos are encrypted (AES-256-GCM, key unlocked by PBKDF2 from the password), so one account can't read another, even from the browser's storage.
- A recovery code is shown once at sign-up. Without the password or the code, the data cannot be recovered by anyone.
- Accounts exist only in the browser where they were made. They don't sync between devices.
- Usernames are visible in the browser's storage. Someone with access to the device can delete the stored data, but not read it.
- Backup files are not encrypted.

## Code
- `src/js/vault.js` accounts, encryption, storage. Replace this file's functions to move to an online service.
- `src/js/app.js` screens and actions
- `src/js/theme.js` colour themes and contrast
- `src/js/stylist.js` outfit scoring and stylist settings (rules on the device, no AI service)
- `src/js/camera.js` live camera, lighting, background removal
- `src/js/garments.js` drawn garments for items without a photo
- `src/js/logic.js` listings, sample data, upgrades from older versions
- `legacy/` the original template, older docs and the earlier Google Drive sync, none of which are used

## Test
`npm install && npx playwright install chromium && npm test`

Selling, buying and captions are a demo. No money moves and nothing is posted.
Fonts: Hedvig Letters Serif and Figtree, SIL Open Font License (`assets/fonts`).
