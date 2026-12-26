# Hidden Chats

A Paseo plugin that hides chats from the sidebar without archiving them. Chats carry a hidden tag in workspace metadata; an eye button in the sidebar footer cycles No hidden, Mixed, and Hidden only, and the workspace right-click menu gains a Hide chat or Show chat row at the top. A PIN-protected padlock can hide the eye and hold the list at No hidden.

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
