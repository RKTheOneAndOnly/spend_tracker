# Spend log: installable Android app with your Google Sheet behind it

About 15 minutes, once. Parts A and B are easiest on a laptop; part C is on your phone.

## A. Connect your Google Sheet (the "connector")
1. Open the Google Sheet the spends should go into.
2. **File → Settings → Time zone → (GMT+05:30) India Standard Time → Save.**
3. **Extensions → Apps Script.** Delete everything in `Code.gs` and paste all of **connector/Code.gs**. If you set up the earlier version, delete its `Index` file too. Click **Save**.
4. In the function dropdown at the top, pick **showKey** and click **Run**. Allow access when Google asks.
   (The "Google hasn't verified this app" screen is normal for your own script: **Advanced → Go to … → Allow**.)
   The **Execution log** shows your key, 64 letters and numbers. Keep this tab open.
5. **Deploy → New deployment →** gear icon → **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**. The key is what keeps others out; that's why it's long.
6. **Deploy** → copy the **Web app URL** (ends in `/exec`).

## B. Put the app online (GitHub Pages, free)
1. Repository: this one (`spend_tracker`).
2. Get the app files into it, either way:
   - **Ask Claude to push them.** Then Claude needs access to the new repository in this session.
   - **Upload them yourself.** On the repository page: **uploading an existing file** → drag in `index.html`, `manifest.webmanifest`, `sw.js` and the 3 `icon-*.png` files → **Commit changes**.
3. **Settings → Pages →** Source: *Deploy from a branch* → Branch: **main**, folder **/(root)** → **Save**.
   After about a minute, the address is `https://rktheoneandonly.github.io/spend_tracker/`.

The repository holds no data and no key, so public is fine.

## C. Install on your phone
1. Open `https://rktheoneandonly.github.io/spend_tracker/` in **Chrome** on your Android.
2. The app opens **Settings**. Paste the **/exec link** and the **key** from part A → **Connect**.
   (Send them to yourself in a private chat or note to copy them on the phone.)
3. Tap **Install app** at the top, or **Chrome ⋮ → Install app**.
   Spend log now has its own icon in your app drawer and opens full screen.

## Updating the connector (needed once for custom categories)
The app works with the older connector, but your categories then stay on one phone only.
To keep them in your Google Sheet (same list on any phone, renames applied to past spends in one go):
1. **Extensions → Apps Script**, replace all of `Code.gs` with the latest **connector/Code.gs**, then **Save**.
2. **Deploy → Manage deployments → ✏️ (edit) → Version: New version → Deploy.**
   The /exec link and your key stay the same, so there's nothing to change in the app.

## Everyday use
- **Log:** pick a category → what for → amount → **Log it**. It shows up in the **App Log** tab of your sheet within seconds.
- **No internet?** Log anyway. The app shows "changes waiting to sync" and sends them when you're back online.
- **Categories:** tap **Edit categories** (or Settings → Categories) to add, rename, recolour, reorder or remove them.
- **Weekly:** in **Settings → Export**, pick *This week* → **Copy rows** (paste into your main sheet), **Share .xlsx** (WhatsApp, Gmail, Drive), **Download .xlsx**, or **Make export tab**.
- **Sheet layout:** in the App Log tab, column G (hidden) holds IDs the app needs for edits. Don't delete it. Sorting rows or typing new rows by hand is fine.

## If something goes wrong
- **"The sheet refused the key":** open the app's Settings and paste the key again, exactly.
- **Key leaked?** In Apps Script, run **resetKey**, then paste the new key into the app.
- **Changed the connector code?** **Deploy → Manage deployments → ✏️ → Version: New version → Deploy.** The /exec link stays the same.
- **App updates:** replace the files on GitHub. The app picks them up the next time it's opened online.
