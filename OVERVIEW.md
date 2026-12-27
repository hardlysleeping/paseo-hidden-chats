# Hidden Chats

Hidden Chats tags a chat so the sidebar can put it away without archiving or deleting it. The tag is metadata on the workspace, so it stays with the chat and every client of the host sees the same tag.

Press the eye to cycle through **No hidden**, **Mixed**, and **Hidden only**. Mixed shows all workspaces and marks tagged ones as Hidden.

## Desktop and web

Right-click a workspace and choose **Hide chat** or **Show chat** at the top of its usual menu. The eye and lock are in the sidebar footer.

## iOS and Android

Select **Settings → Sidebar → Sidebar view → Hidden Chats** on each device. The plugin replaces the list between Paseo’s header and footer with a list ordered by most recent prompt. Tap a workspace to open it. Long press to hide it. To restore it, use the eye in **More** to switch to Mixed or Hidden only, then long press the workspace again.

## Optional PIN

Set a PIN under **Settings → Plugins → Hidden Chats**. Press the padlock in the footer or **More** to hide the eye and switch to No hidden. Enter the PIN to restore the previous view. Clearing the PIN turns off the lock.

The PIN is stored in plain text in the plugin’s host settings. It only controls the sidebar filter. Anyone with access to Paseo can still open chats elsewhere or switch to the default mobile sidebar to see all workspaces.

## What it reads and changes

- Reads the workspace list and its metadata, and this plugin's own settings.
- Writes one workspace metadata key, `paseo-hidden-chats.hidden`, when a chat is hidden or shown. That is the only change it makes to your workspaces.
- The eye position and lock state are device settings, so each client keeps its own.
- No network requests, no subprocesses, and no files written outside Paseo's plugin storage.
- Desktop filtering and menu actions depend on Paseo’s sidebar markup. Changes to that markup may require a plugin update. Mobile uses the official sidebar view API.
