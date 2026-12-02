# Privacy and security

Daily Journal has no server of its own and sends nothing to anyone except the Web App inside your spreadsheet.
This page lists what is stored where, who can reach it, and what you can do to keep it safe.

## What is stored where

| What | Where | Stored on disk? | Who can read it |
| --- | --- | --- | --- |
| Journal entries | Your Google Sheet | Yes, at Google | Whoever has access to the sheet (personal: only you) |
| Old and deleted entry text | The sheet's version history | Yes, at Google | Same as above |
| Unsaved draft | Chrome session storage | **No**, memory only; erased when Chrome quits | Only the extension |
| Web App URL, key, your tab, reminder settings | Chrome local extension storage | Yes, **not encrypted**, in your Chrome profile | The extension; anyone or anything with access to your computer account |
| Date of the last reminder | Chrome local extension storage | Yes | Same as above |
| Key (server side) | The spreadsheet's Script properties | Yes, at Google | The sheet's owner and its editors |
| Request log | Apps Script → Executions | Yes, at Google | The owner. Time and result only; never entry text or the key |

The extension makes no other network requests: no analytics, no third-party code, no other servers.

## How access is controlled

- The Web App is deployed with **Who has access: Anyone** because the extension can't sign in to Google. The
  **key** is what protects it: every request must carry it, and a request without the right key gets
  "unauthorized" and nothing else.
- Generated keys are 64 random hexadecimal characters, far beyond what can be guessed.
- The key travels only inside HTTPS request bodies, never in a URL, and only to an
  `https://script.google.com/macros/s/…/exec` address. The extension refuses to send it anywhere else and never
  sends your Google cookies.
- The script asks Google only for access to **this one spreadsheet** and permission to show dialogs. It cannot
  read your other files, send email, or contact other servers.
- In team sheets, a request can only reach a tab that exists and has the journal header row, so a typo or
  another tab's name (for example "Budget") never receives entries.
- Text that looks like a formula (starting with `=`, `+`, `-` or `@`) is stored as plain text, never run.

## What it can't protect against

- **Someone using your computer account, or malware running as you.** They could read the key from Chrome's
  profile. Any extension that stores a credential has this limit.
- **A compromised Google account.** The spreadsheet and its script are only as safe as the account.
- **People you share the spreadsheet with.** Editors can read the key and change the script; viewers can read
  every tab. In a team sheet this is by design.
- **Sharing the key by accident**, for example in a group chat or a screenshot.

## Recommendations

1. Turn on **2-step verification** or a **passkey** for your Google account.
2. Turn on disk encryption: **FileVault** on macOS, **BitLocker** on Windows. Encrypt backups that contain your
   Chrome profile.
3. Keep the key in a password manager, and send it only in direct messages.
4. Personal journals: don't share the spreadsheet with anyone.
5. Keep **one** active deployment (Deploy → Manage deployments); archive any others.
6. If the key may have leaked: **Daily Journal → New secret key**, then paste the new key in Settings (and, for
   a team, send it to everyone). The old key stops working immediately.
7. If Google asks you to authorize permissions beyond "this spreadsheet" and "display content in prompts", stop
   and check the script.
8. If Chrome's **Enhanced spell check** is on, what you type is sent to Google's spelling service. It is off by
   default (`chrome://settings/languages`).

## Deleting entries

Delete in the journal removes the row, but the sheet's **version history** still holds the old text. To remove
it completely, also delete old versions or make a fresh copy of the spreadsheet.
