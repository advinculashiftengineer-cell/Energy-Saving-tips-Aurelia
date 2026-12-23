# Aurelia Energy Tip: daily email

Sends one email a day from your Gmail account, at the time you set on the settings page (7:00 AM Manila time at first).

## Install
1. Copy both files in `netlify/functions` (`energy-tip.mjs` and `energy-tip-emails.mjs`) into the functions folder of the **Utility Tracker** site's GitHub repo (the folder that holds its other functions).
2. In that repo's `package.json`, make sure `dependencies` includes `nodemailer` and `@netlify/blobs`. The lines to add are in `package.json.example`. Do not replace your own `package.json`.
3. In Netlify, open the tracker site's environment variables and check these:

| Variable | Value |
|---|---|
| `GMAIL_USER` | Your Gmail address |
| `GMAIL_APP_PASSWORD` | Your Gmail app password |
| `GEMINI_API_KEY` | Your Gemini key |
| `GROQ_API_KEY` | Your Groq key (backup) |
| `MONITOR_URL` | Address of the Building Monitoring site, e.g. `https://your-monitor.netlify.app` |
| `MONITOR_PIN` | The team PIN of that site |
| `TIP_PIN` | A PIN you choose for the email page, at least 6 characters |

   If your site already uses other names for the Gmail or AI values, add these names too.
4. Commit and let Netlify deploy.
5. Open `https://your-tracker-site.netlify.app/energy-tip`, enter the PIN and press **Send test to me**. Only the Gmail sender receives it.
6. When it looks right, choose the sending time, add the team's emails and press **Save**. No redeploy is needed.

## Good to know
- The building picture and icons are stored inside the function file, so no image hosting is needed.
- If a source is down, the email still goes out and says which part is missing. The reason is in the function log.
- If "utility readings could not be loaded" appears, the readings are stored somewhere the function did not look. Set `TRACKER_STORE` and `TRACKER_KEY` to the Netlify Blobs store and key used by the tracker's data function.
- If Gemini and Groq both fail, built-in tips are used. They rotate daily and still react to the readings and forecast.
- The function checks every 15 minutes whether the email is due, and sends it once a day. If sending fails, it tries again within the hour, up to 3 times.
- **Run now** in Netlify only runs that check. Use **Send test to me** on the page for tests.

## How the utility figures are kept accurate
- They are read from the tracker's saved data on each run and calculated with the tracker's own formula.
- Each utility is compared up to its last logged day. A reading that is not in yet does not look like a drop.
- The comparison is hidden, with the reason shown, when more than 10% of days are missing in either month.
- "Check in the tracker" points out unusual rates, identical entries and late logging.
- An AI tip containing a number that is not in the data is replaced with a built-in tip.
- The function log shows which store was read, the number of rows and the newest reading.

## Building equipment
The AI follows the "Building equipment" list inside `energy-tip.mjs`. Edit that list if equipment changes.

## Sending from Outlook (Microsoft 365 work account)
Personal @outlook.com and @hotmail.com accounts are not supported here. Use Gmail for those.

Ask your IT administrator to:
1. Register an app in Microsoft Entra ID, for this organization only.
2. Allow it to send mail (Microsoft Graph `Mail.Send`, application type), limited to the one sending mailbox with "RBAC for Applications" in Exchange Online.
3. Create a client secret and note its expiry date.

Then add these four variables in Netlify. When all four are set, Outlook is used instead of Gmail.

| Variable | Value |
|---|---|
| `MS_TENANT_ID` | Directory (tenant) ID |
| `MS_CLIENT_ID` | Application (client) ID |
| `MS_CLIENT_SECRET` | The client secret value |
| `MS_SENDER` | The mailbox that sends the email |

Redeploy, and use Send test to me on the settings page. To go back to Gmail, remove the four variables.
