# Openly email reminders (Google Apps Script)

Free backend for deadline reminders and the Monday digest. Subscribers live in a private Google Sheet; mail is sent from the Google account that owns the script (consumer Gmail: up to 100 recipients/day).

## Setup (once, ~10 minutes)

1. Use a **separate Google account for Openly** (emails are sent from it and show its name).
2. Create a sheet: <https://sheets.new> → name it `Openly subscribers`.
3. **Extensions → Apps Script.** Replace the code with `Code.gs` from this folder. Save.
4. Project Settings (⚙️) → Time zone: `(GMT+02:00) Kyiv`.
5. In the editor pick function `setup` → **Run** → allow the permissions (Advanced → Go to project).
6. **Deploy → New deployment → Web app**: Execute as **Me**, Who has access **Anyone** → Deploy → copy the URL (`https://script.google.com/macros/s/…/exec`).
7. GitHub repo → Settings → Secrets and variables → Actions → **Variables** → `REMINDERS_URL` = that URL. Re-run the workflow so the site shows the forms.

After changing `Code.gs`: Deploy → Manage deployments → ✏️ → Version: New version (keeps the same URL).
