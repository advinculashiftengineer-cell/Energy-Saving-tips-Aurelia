# Aurelia Energy Tips (separate Netlify site)

Sends one email a day from your Gmail account. The settings page is at `/energy-tip` on this site.

## Install
Netlify Drop (dragging a folder in) does not run this project reliably. Deploy it from GitHub.

1. Unzip this package.
2. Create a new private GitHub repository. Upload everything inside the folder, so that `netlify.toml`, `package.json`, `netlify` and `public` are at the top level.
3. In Netlify, link this site to that repository (or import the repository as a new project). Leave the build settings as they are.
4. Add the variables below, then deploy again.
5. Open the site, enter the PIN and press **Send test to me**.

| Variable | Value |
|---|---|
| `GMAIL_USER` | Your Gmail address |
| `GMAIL_APP_PASSWORD` | Your Gmail app password |
| `TIP_PIN` | A PIN you choose, at least 6 characters |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | Your AI keys |
| `MONITOR_URL`, `MONITOR_PIN` | Building Monitoring site address and team PIN |
| `TRACKER_SITE_ID` | Site (project) ID of the Utility Tracker site in Netlify |
| `TRACKER_TOKEN` | A Netlify personal access token from the account that owns the tracker |

The token can act on your whole Netlify account. Mark it as secret, set an expiry date, and never put it in GitHub.

## Good to know
- If a source is down, the email still goes out and says which part is missing. The reason is in the function log.
- The function checks every 15 minutes whether the email is due and sends it once a day. If sending fails, it tries again within the hour, up to 3 times. Use **Send test to me** for tests, not Run now.
- Press **Check tracker** on the settings page to see whether the tracker is connected, and why not. If the readings are not found, set `TRACKER_STORE` and `TRACKER_KEY` to the Netlify Blobs store and key the tracker uses.
- If Gemini and Groq both fail, built-in tips are used.
- To change the building equipment, edit the "Building equipment" list in `energy-tip.mjs`.
