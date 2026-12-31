# Google login + Drive setup (about 10 minutes, free)

1. Go to https://console.cloud.google.com and create a project (e.g. "Atelier Wardrobe").
2. **APIs & Services > Library:** enable **Google Drive API**.
3. **APIs & Services > OAuth consent screen:** choose External, fill in app name and your email.
   - Add the scope `.../auth/drive.appdata` (plus openid, email, profile).
   - While the app is in **Testing**, add each tester's Gmail under **Test users** (up to 100). Others will see an "unverified app" warning or be blocked.
4. **Credentials > Create credentials > OAuth client ID > Web application.**
   - **Authorized JavaScript origins:** add every address you use, exactly, e.g.
     `http://localhost:3000` and `https://YOURNAME.github.io` (no path, no trailing slash).
   - No redirect URI is needed.
5. Copy the Client ID and paste it into `src/js/config.js`:
   `window.AIW_CONFIG = { GOOGLE_CLIENT_ID: 'xxxx.apps.googleusercontent.com' };`
6. Redeploy (GitHub Pages / Render) and open the site. A login screen appears.

Notes
- Google login does **not** work when you double-click `index.html` (file://). Use `npm start` or your hosted URL.
- Data is saved to a hidden app-only folder in the user's own Drive. You can't read it and it doesn't use your storage.
- The Client ID is public by design. Never put a client *secret* in this project.
- Access tokens last about an hour. After a page reload the user taps **Reconnect to Drive** in the account menu.
- Last save wins if the same account edits on two devices at once.
- To go beyond 100 users you must submit the app for Google verification.
