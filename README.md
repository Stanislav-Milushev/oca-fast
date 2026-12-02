# OCA Fast

A browser add-on that makes the **HPE OCA configuration menu** noticeably faster – especially when you change quantities, expand sections or open dropdowns in large configurations.

It runs entirely in your browser. It does not change any configuration data and does not send data anywhere.

---

## Install (one time, ~2 minutes)

1. **Install Tampermonkey** in Edge or Chrome from your browser's extension store.
2. **Allow user scripts** (needed in Chrome/Edge 138 and newer):
   open `edge://extensions` or `chrome://extensions` → **Tampermonkey** → **Details** → turn on **Allow user scripts**.
3. **Install OCA Fast:** open the link below and click **Install** on the Tampermonkey page:

   👉 **https://raw.githubusercontent.com/Stanislav-Milushev/oca-fast/main/oca-fast-menu.user.js**

4. Open OCA (or reload it with **F5**). A small **OCA Fast** panel appears at the bottom left.

That's it. **Updates are installed automatically** – you don't need to do anything else.

---

## Using it

- Click **+** on the panel to open it, **–** to close it.
- **Mode → On** is the normal setting. **Off** turns OCA Fast off (reload the page afterwards).
- **Recommended settings** restores the default configuration if something feels off.
- **Advanced settings** contains the individual switches – normally there is no need to change them.

## Updates

- New versions are installed automatically by Tampermonkey.
- When a new version is available, a red **Update** badge appears on the panel. Open the panel and click **Install update** if you want it right away.
- You can also click **Check for updates** at any time.

## Something not working?

1. Open the panel → **Mode → Off** → reload the page (F5). OCA now runs exactly as without the add-on.
2. Please tell us what happened: open **Diagnostics & feedback** → **Download log (JSON)** and send the file to the maintainer (Stan Milushev).

## Uninstall

Tampermonkey icon → **Dashboard** → OCA Fast → trash icon.

---

<sub>Only works on `ngc-pro-oca-internal.its.hpecorp.net`. Not an official HPE tool.</sub>
