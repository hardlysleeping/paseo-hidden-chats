# Hidden Chats

Hidden Chats tags a chat so the sidebar can put it away without archiving or deleting it. The tag is metadata on the workspace, so it stays with the chat and every client of the host sees the same tag.

An eye button in the sidebar footer walks three states, one press each: No hidden (tagged chats are taken out of the sidebar), Mixed (everything shows and tagged chats carry a quiet Hidden badge), and Hidden only (only tagged chats are shown). Right-click a chat to hide or show it. On the desktop app, the Hide chat or Show chat row sits at the top of the workspace's usual right-click menu, above the app's own items, which stay where they are.

## How it works

Paseo's plugin API has no hook for filtering sidebar rows or adding to the workspace menu, so the desktop client does both in its own page: a small stylesheet hides the tagged rows for the current eye state, and the menu row is added to the open menu in the same style as the native items. The phone apps do not run this layer, so there the tag is stored but the sidebar is not filtered and the menu row does not appear.

## Setup

Hiding and filtering need no setup. The lock is optional: set a PIN in Settings, then Plugins, then Hidden Chats. The PIN is stored as plain text in this plugin's host settings. Pressing the padlock in the footer hides the eye and keeps the sidebar at No hidden until the PIN is entered in the padlock's popover. Clearing the PIN turns the lock off.

## What it reads and changes

- Reads the workspace list and its metadata, and this plugin's own settings.
- Writes one workspace metadata key, `paseo-hidden-chats.hidden`, when a chat is hidden or shown. That is the only change it makes to your workspaces.
- The eye position and lock state are device settings, so each client keeps its own.
- No network requests, no subprocesses, and no files written outside Paseo's plugin storage.
- Known limits: filtering and the menu row apply to the desktop and web clients only. Because they stand on the app's sidebar markup, a Paseo update that changes that markup can disable them until the plugin is updated.
