# Hidden Chats

Hide chats from the sidebar without archiving or deleting them. When you hide or restore a chat, the change syncs across devices connected to the same Paseo host.

## Hide or restore a chat

**Desktop and web** — Right-click a workspace and choose **Hide chat**. To restore it, switch to **Hidden chats only**, right-click the workspace and choose **Show chat**.

**iOS and Android** — On each device, select **Settings → Sidebar → Sidebar view → Hidden Chats**. Tap a workspace to open it or long press to hide it. To restore it, switch to **Hidden chats only** and long press it again.

## Choose which chats appear

Use the **visibility toggle** (eye icon) in the sidebar footer or the **More** menu on phones. Each press switches to the next view.

- **Exclude hidden chats** keeps hidden chats out of the list. This is the default.
- **All chats** includes every chat and marks hidden ones with a **Hidden** label.
- **Hidden chats only** shows just the chats you’ve hidden.

## Optional PIN lock

Set a PIN in **Settings → Plugins → Hidden Chats**. Press the padlock to exclude hidden chats and hide the visibility toggle on this device. Press the padlock again and enter your PIN to restore your previous view.

The PIN only locks the sidebar filter. Anyone with access to Paseo can still open chats elsewhere or switch to the default mobile sidebar. The host stores the PIN in plain text. Clear it and save to turn off the lock.

## Install

```
paseo plugin add https://github.com/hardlysleeping/paseo-hidden-chats
```

## Development

```
npm install
npm run typecheck
npm test
```

Paseo plugin manifest: `paseo-plugin.json`. The listing overview is `OVERVIEW.md`.
