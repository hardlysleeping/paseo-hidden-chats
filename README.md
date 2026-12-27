# Hidden Chats

Hide workspaces without archiving them. Hidden tags sync through the Paseo host. Each device keeps its own view and lock state.

- **Desktop and web** — Right-click a workspace and choose **Hide chat** or **Show chat**.
- **iOS and Android** — Select **Settings → Sidebar → Sidebar view → Hidden Chats** on each device. Tap to open a workspace. Long press to hide it or remove its hidden tag.
- **Eye** — Cycle through No hidden, Mixed, and Hidden only. On phones, look in the sidebar’s **More** menu. To restore a chat, switch to Mixed or Hidden only and long press it.
- **Lock** — Set a PIN under **Settings → Plugins → Hidden Chats**, then press the padlock. Unlocking restores the previous view.

The PIN is stored in plain text on the host. It controls the eye only. Switching to the default phone sidebar shows all chats, even when locked.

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
