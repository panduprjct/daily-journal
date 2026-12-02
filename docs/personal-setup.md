# Personal setup

Your own private journal: a spreadsheet only you own, a key only you know. About 10 minutes, once.

You need: Google Chrome, a Google account, and the Daily Journal folder (or a template link from whoever
shared it with you).

## 1. Create your sheet

**If you were given a template link:** open it and click **Make a copy**. The copy is yours alone.

**Otherwise:**

1. Create a blank Google Sheet, e.g. "Daily Journal".
2. Open **Extensions → Apps Script**, replace everything in `Code.gs` with the contents of
   [`apps-script/Code.gs`](../apps-script/Code.gs), and save (⌘S / Ctrl+S).
3. At the top left, click **Untitled project** and rename it to `Daily Journal`.

## 2. Run Set up

1. Reload the spreadsheet. After a few seconds a **Daily Journal** menu appears.
2. Click **Daily Journal → Set up**.
3. Google asks you to authorize the script. Choose your account → **Advanced** → **Go to Daily Journal** →
   **Allow**. The "Google hasn't verified this app" warning appears because the script is your own copy, not a
   published app. The permissions should only be to **see and edit this spreadsheet** and to **display content
   in prompts**. If it asks for anything else, stop.
4. If the first click only authorized, click **Set up** again.
5. Set up creates a `Journal` tab and shows your **secret key** once. Click **Copy** and store it in your
   password manager. (If you lose it: Extensions → Apps Script → Project Settings → Script properties → `SECRET`.)

## 3. Set the time zone

**File → Settings → Time zone**: choose yours, so "Created at" and "Updated at" show your local time.

## 4. Deploy the Web App

1. Open **Extensions → Apps Script → Deploy → New deployment**.
2. Click the gear next to "Select type" → **Web app**.
3. Description: anything, e.g. `v1`. **Execute as: Me. Who has access: Anyone.** Click **Deploy**.
4. Copy the **Web app URL** (it ends in `/exec`).

"Anyone" only means the URL can be reached; without your key it returns nothing. The extension can't sign in to
Google, so the key is what protects your journal.

## 5. Connect the extension

1. Install the extension (see [Install the extension](../README.md#install-the-extension)). Its Settings page
   opens.
2. Paste the **Web App URL** and the **secret key**. Leave **Your tab** on `Journal`.
3. Click **Test connection**: it should say **✓ Connected to tab “Journal”**.
4. Choose the reminder time (or turn it off) and whether to allow deleting entries, then **Save settings**.

Click the icon (or press Alt+J / Option+J) and write your first entry.

## Daily reminder

At the time you set, a silent notification appears if today's entry is still empty. It appears at most once a
day; if Chrome was closed at that time, it appears when Chrome next starts that day. Click it to open the
journal.

On macOS, allow notifications for Chrome: **System Settings → Notifications → Google Chrome** (there are two
entries; allow both), and make sure Do Not Disturb is off. The "Write now" button doesn't show on macOS; click
the notification itself.

## Later

- **Change the reminder or other settings:** right-click the icon → **Options**.
- **The key leaked or was shared by mistake:** in the sheet, **Daily Journal → New secret key**, then paste the
  new key in the extension's Settings. The old key stops working immediately; no redeploy needed.
- **A new version of the script:** replace `Code.gs`, save, then **Deploy → Manage deployments → Edit →
  Version: New version → Deploy**. The URL stays the same.
- **Keep it private:** don't share this spreadsheet. Anyone with edit access could open its script and read
  your key; anyone with view access can read your entries.
- **Keep one deployment:** under Deploy → Manage deployments, archive any extra deployments you don't use.
- **Removing it:** remove the extension at `chrome://extensions`, and archive the deployment. Your entries stay
  in the spreadsheet.
