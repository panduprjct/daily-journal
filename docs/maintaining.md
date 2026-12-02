# Maintaining and sharing

Notes for whoever maintains this project and hands it out to other people.

## Sharing with other people

Give people two things:

1. **The extension:** a zip of the `extension` folder (or the whole repository). They load the `extension`
   folder with **Load unpacked**.
2. **A template spreadsheet** (personal use) or **the team spreadsheet's URL and key** (team use).

### Making the template

The template is an empty spreadsheet that already contains the script, so people can copy it instead of pasting
code.

1. Create a new blank spreadsheet, e.g. "Daily Journal (template)".
2. **Extensions → Apps Script**: paste [`apps-script/Code.gs`](../apps-script/Code.gs), save, and rename the
   project to `Daily Journal`.
3. **Don't run Set up and don't deploy.** The template must have no key, no deployment and no entries.
4. **Share → General access → Anyone with the link → Viewer.** Never give anyone edit access to the template, or
   they could change the script everyone copies.
5. Hand out the link with everything after the spreadsheet ID (`/edit…`) replaced by **`/copy`**. Opening it
   offers "Make a copy".

Never use your own journal as the template: a copy could carry its entries and key. People opening the template
link can see the owner's Google account name.

## Releasing a new version

### Extension

1. Bump `"version"` in `extension/manifest.json` (e.g. `1.0.0` → `1.1.0`).
2. Hand out the new `extension` folder. People replace their files and click reload in `chrome://extensions`.
   Settings are kept.

### Script

`Code.gs` has a `VERSION` constant that `ping` reports. The extension's `MIN_SCRIPT_VERSION`
(`extension/lib/api.js`) is the oldest script it works with; Settings tells people when their sheet's script is
older.

- **Bump `VERSION`** whenever the request/response format changes.
- **Only add, never remove or rename** fields and actions, so an older extension keeps working with a newer
  script.
- **Raise `MIN_SCRIPT_VERSION`** only when the extension truly needs the newer script, and tell people to update
  their sheet first.
- Everyone with their own spreadsheet updates it themselves: paste the new `Code.gs`, then **Deploy → Manage
  deployments → Edit → Version: New version → Deploy**. The URL stays the same. Team members do nothing; their
  owner updates the shared sheet.

Version history:

| Script version | Change |
| --- | --- |
| 1 | `ping`, `get`, `save`, `delete` |
| 2 | (internal; superseded) |
| 3 | Team sheets: requests may carry `name` (the person's tab); answers include `sheet`; `NO_TAB` error |
| 4 | `tabs` action lists the journal tabs for the Settings picker |

## Manual test checklist

Before handing out a release, check on a real spreadsheet:

- New date → Save adds exactly one row with Created at and Updated at; saving again updates the same row.
- Saving an earlier date inserts it in date order.
- Text starting with `=`, `+`, `-`, `@` and `'` reads back exactly as typed.
- Yesterday's plan shows as faded text; → accepts it; typing ignores it; an untouched suggestion saves nothing.
- Type, close the popup, reopen: the draft is back as "Unsaved changes"; quitting Chrome clears it.
- Changing the date with unsaved text asks Discard / Stay.
- Wi-Fi off → Save shows the no-internet message and keeps the text; Save works again after reconnecting.
- A wrong key shows "Secret key rejected".
- Allow delete off → no Delete button; on → confirm step, row removed.
- The reminder fires at the set time only when today is empty, once a day, and after a Chrome restart if missed.
- Team sheet: Add person, pick the tab in Settings, entries land only in that tab; a missing tab shows "No
  journal tab named …".
- Light and dark mode are readable.
