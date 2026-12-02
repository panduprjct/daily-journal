# Team setup

One shared spreadsheet for a team, with a tab per person. Everyone writes in their own tab, through the
extension or directly in Google Sheets, and a lead can read everyone's journal in one place.

This setup suits a team that already shares an editable spreadsheet and trusts each other with it. Before
starting, read [Who can see and change what](#who-can-see-and-change-what).

## Roles

- **Owner:** the person who sets up the spreadsheet and deploys the Web App, usually the team lead. The Web App
  runs as the owner, and the owner can read every tab, including old and deleted text in the version history.
  Pick someone who will stay with the team and has 2-step verification on their Google account.
- **Members:** everyone who writes a journal, including the owner if they want one.

## Owner: set up the spreadsheet (once)

1. Follow [Personal setup](personal-setup.md) steps 1–4: create the sheet, run **Set up**, set the time zone,
   deploy the Web App. Keep the key that Set up shows; this is the **team key**.
2. For each member: **Daily Journal → Add person…** and type their name, e.g. `Rina`. This creates a `Rina` tab
   with the journal columns. Create one for yourself too if you write a journal.
3. Share the spreadsheet with the members (**Share**, as **Editor** if they should also edit in Sheets, or
   **Viewer** if they should only read).
4. Send each member, privately (a direct message, not a group chat):
   - the **Web App URL**,
   - the **team key**,
   - the extension folder (or a zip of it).

## Members: connect the extension (once)

1. Install the extension (see [Install the extension](../README.md#install-the-extension)). Its Settings page
   opens.
2. Paste the **Web App URL** and the **team key** you received.
3. Click **Test connection**. This loads the sheet's tabs.
4. Under **Your tab**, pick your own tab (e.g. `Rina`) and click **Test connection** again: it should say
   **✓ Connected to tab “Rina”**.
5. Choose the reminder time and whether to allow deleting entries, then **Save settings**.

From then on, the journal reads and writes only your tab. You can also open the spreadsheet and edit your tab
directly; the journal shows the latest version the next time it loads that date.

If the sheet's script is an older version, Settings shows a text box instead of a list: type your tab's name
exactly. A misspelled name shows "No journal tab named …" and writes nothing.

## Owner: running the team

- **New member:** Daily Journal → Add person…, share the spreadsheet, send them the URL and key.
- **Someone leaves:** remove their access to the spreadsheet, then **Daily Journal → New secret key** and send
  the new key to everyone still on the team. Each person pastes it in Settings once.
- **The key was posted somewhere it shouldn't be:** same as above: New secret key, send it to everyone.
- **Don't rename a member's tab or change its header row** without telling them. Their journal would show "No
  journal tab named …" until they pick their tab again in Settings.
- **A new version of the script:** replace `Code.gs`, save, then **Deploy → Manage deployments → Edit →
  Version: New version → Deploy**. Members don't need to do anything; the URL stays the same.
- **Unexpected permission requests:** members with edit access can change the script. If Google ever asks you
  to authorize anything beyond "see and edit this spreadsheet" and "display content in prompts", stop and check
  `Code.gs` before allowing it. Without your approval, the script can't reach anything outside the spreadsheet.

## Who can see and change what

- **Everyone with the team key** can read and write every person's tab through the extension, just as every
  editor can by hand. The script runs as the owner, so it also ignores protected ranges.
- **Everyone with edit access** can open the spreadsheet's Apps Script and see the key.
- **Viewers** can read every tab but can't change anything or see the key.
- **The owner** can read everything, including old and deleted text in **File → Version history**.
- **Version history:** changes made through the extension show the owner's name; changes made directly in
  Sheets show the person who made them.
- **The `Journal` tab is shared too.** Members who leave **Your tab** on Journal write into it. Owners: write in
  a tab with your own name, and keep private notes in a separate personal spreadsheet.

If people should not be able to read each other's journals, don't use a team sheet: give everyone the
[personal setup](personal-setup.md) instead, and have them share their own sheet with the lead as **Viewer**.

## Good to know

- Unsaved text belongs to one journal. If someone changes the URL or **Your tab** in Settings while the journal
  holds unsaved text, that text is discarded (with a notice) rather than saved into another person's tab.
- New dates are inserted in date order in each tab. Sorting a tab by hand is fine.
- Ten people writing a few times a day is well within Google's limits. If two saves collide, one person sees
  "The sheet is busy" and just tries again.
