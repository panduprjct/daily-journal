# Daily Journal

A small Chrome extension for a daily work journal. Each day you write **what you did** and **what you plan for
tomorrow**; the entry is saved as one row per date in a Google Sheet you own. Tomorrow, your plan shows up as a
suggestion for "What I did".

Use it on your own, or as a team that shares one spreadsheet with a tab per person.

## Features

- One entry per date, saved to your Google Sheet: no other server, account or database.
- Yesterday's plan offered as faded text in "What I did"; press → to use it.
- Unsaved text survives closing the popup (kept in memory until Chrome quits, never on disk).
- Move between days with ‹ ›, the date picker or Alt+← / Alt+→; entries stay in date order in the sheet.
- Optional silent daily reminder if you haven't written today.
- Optional delete, with a confirm step.
- Works for a single person or a team sharing one spreadsheet (one tab each).

## How it works

```
Chrome extension ──HTTPS, secret key──▶ Apps Script Web App ──▶ Google Sheet
 (popup, settings,                       (in the sheet; runs as     (one tab per person,
  daily reminder)                         the sheet's owner)         one row per date)
```

The extension talks only to an Apps Script Web App that lives inside the spreadsheet. Every request carries a
secret key; without it the Web App returns nothing. Entries are stored only in the sheet. See
[Privacy and security](docs/privacy-and-security.md) for exactly what is stored where.

## Choose your setup

| | Personal | Team |
| --- | --- | --- |
| Who | One person, their own journal | A team sharing one spreadsheet, e.g. 10 people and a lead |
| Spreadsheet | Your own copy, private | One shared spreadsheet, one tab per person |
| Key | Your own | One key shared by the team |
| Who can read entries | Only you | Everyone with access to the sheet (usually the whole team) |
| Guide | [Personal setup](docs/personal-setup.md) | [Team setup](docs/team-setup.md) |

Both use the same extension and the same script.

## Requirements

- Google Chrome 123 or newer (desktop).
- A Google account. A personal Gmail account works best; some company (Workspace) accounts don't allow the
  Web App's "Anyone" access.

## Install the extension

1. Put the `daily-journal` folder somewhere permanent. Deleting it later removes the extension.
2. Open `chrome://extensions`, turn on **Developer mode** (top right), click **Load unpacked** and select the
   **`extension`** folder inside it.
3. The Settings page opens. Fill it in as described in your setup guide.
4. Pin the icon from the puzzle-piece menu.

Chrome may show a banner about developer-mode extensions now and then; it is harmless.

## Keyboard shortcuts

| Keys | Where | Action |
| --- | --- | --- |
| Alt+J (Option+J on Mac) | Anywhere in Chrome | Open the journal (change it at `chrome://extensions/shortcuts`) |
| Ctrl+Enter or ⌘+Enter | Journal | Save |
| → | Empty "What I did" box showing yesterday's plan | Use that plan |
| Alt+← / Alt+→ | Journal | Previous / next day |
| Esc | Journal | Close (unsaved text is kept until Chrome quits) |

## Troubleshooting

| Message | What to do |
| --- | --- |
| Set up the connection first | Open Settings (right-click the icon → Options) and enter the Web App URL and key. |
| Secret key rejected. Check Settings. | The key is wrong or was replaced. Paste the current key in Settings. |
| No journal tab named “…” | Your tab was renamed or removed. In Settings, click Test connection and pick your tab again. |
| Your sheet's script is outdated | The sheet's owner pastes the latest `apps-script/Code.gs` and deploys a new version. |
| Script error. Check the Web App deployment | The URL is wrong, the deployment was removed, or it isn't set to "Anyone". |
| No internet connection / Google didn't respond | Try again; your text stays in the journal until it's saved. |
| The sheet is busy | Someone else is saving at the same moment. Try again. |
| No reminder appears | Check that the reminder is on in Settings, that Chrome may send notifications (macOS: System Settings → Notifications → Google Chrome, both entries), and that Do Not Disturb is off. |

## Updating

- **Extension:** replace the files in the `extension` folder with the new version, then click the reload icon
  on the extension's card in `chrome://extensions`. Your settings stay.
- **Script:** whoever owns the sheet replaces `Code.gs` (Extensions → Apps Script), saves, then
  **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. The URL stays the same, and
  nobody else needs to do anything.

## Project structure

```
extension/      the Chrome extension (load this folder)
apps-script/    Code.gs, the script that goes into the spreadsheet
docs/           setup guides, privacy and security, notes for maintainers
```

## Documentation

- [Personal setup](docs/personal-setup.md)
- [Team setup](docs/team-setup.md)
- [Privacy and security](docs/privacy-and-security.md)
- [Maintaining and sharing](docs/maintaining.md): the template, releases and versioning
