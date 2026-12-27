import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

/** The eye's three stops, in the order a click walks them. */
export const HIDDEN_VIEWS = ["hidden", "revealed", "only"] as const;
export type HiddenView = (typeof HIDDEN_VIEWS)[number];

export const VIEW_LABELS: Record<HiddenView, string> = {
  hidden: "Exclude hidden chats",
  revealed: "All chats",
  only: "Hidden chats only",
};

/** The settings screen id, for opening it from the popover or Command Center. */
export const SETTINGS_SCREEN_ID = "settings";

/** Workspace metadata key carrying the hidden tag; Paseo stores it without reading it. */
export const HIDDEN_METADATA_KEY = "paseo-hidden-chats.hidden";

export function isHiddenMetadata(metadata: Readonly<Record<string, unknown>>): boolean {
  return metadata[HIDDEN_METADATA_KEY] === true;
}

export function nextView(view: HiddenView): HiddenView {
  const index = HIDDEN_VIEWS.indexOf(view);
  return HIDDEN_VIEWS[(index + 1) % HIDDEN_VIEWS.length] ?? "hidden";
}

/** no hidden: hidden chats are hidden; mixed: everything shows; hidden only: only hidden chats. */
export function showsChat(view: HiddenView, hidden: boolean): boolean {
  if (view === "revealed") return true;
  if (view === "only") return hidden;
  return !hidden;
}

/** The chat keys the sidebar takes rows away for under this view. */
export function filteredOutKeys(
  view: HiddenView,
  hiddenKeys: readonly string[],
  allKeys: readonly string[],
): string[] {
  if (view === "revealed") return [];
  if (view === "only") {
    const hidden = new Set(hiddenKeys);
    return allKeys.filter((key) => !hidden.has(key));
  }
  return [...hiddenKeys];
}

/** The app's own test ids that name a workspace row's menu and its items. */
export const CONTEXT_MENU_TESTID_PREFIX = "sidebar-workspace-context-menu-";
export const MENU_ITEM_TESTID_PREFIX = "sidebar-workspace-menu-";
const MENU_ITEM_ACTIONS = [
  "copy-branch-name",
  "copy-path",
  "mark-as-read",
  "mark-as-unread",
  "open-folder",
  "labels",
  "select",
  "archive",
  "rename",
  "pin",
];

/** The workspace key in `sidebar-workspace-menu-<action>-<serverId>:<workspaceId>`, or null. */
export function workspaceKeyFromMenuItemTestId(testId: string): string | null {
  if (!testId.startsWith(MENU_ITEM_TESTID_PREFIX)) return null;
  const rest = testId.slice(MENU_ITEM_TESTID_PREFIX.length);
  for (const action of MENU_ITEM_ACTIONS) {
    const prefix = `${action}-`;
    if (rest.startsWith(prefix) && rest.length > prefix.length) return rest.slice(prefix.length);
  }
  return null;
}

/** The workspace key in `sidebar-workspace-context-menu-<serverId>:<workspaceId>`, or null. */
export function workspaceKeyFromContextMenuTestId(testId: string): string | null {
  if (!testId.startsWith(CONTEXT_MENU_TESTID_PREFIX)) return null;
  const key = testId.slice(CONTEXT_MENU_TESTID_PREFIX.length);
  return key.length > 0 ? key : null;
}

export function hasPin(pin: string): boolean {
  return pin.trim().length > 0;
}

export function pinMatches(pin: string, input: string): boolean {
  return hasPin(pin) && input.trim() === pin.trim();
}

/** A lock with no PIN could never be opened, so it only takes effect when a PIN is set. */
export function isLocked(doc: ViewDoc, pin: string): boolean {
  return doc.locked && hasPin(pin);
}

/** The PIN lives in host settings as plain text: set once, asked wherever the eye is locked. */
export const pinSettings = defineSettings({
  id: "pin",
  scope: "host",
  version: 1,
  schema: z.object({
    pin: z.string().max(200).default(""),
  }),
});
export type PinDoc = z.infer<typeof pinSettings.schema>;

/** The eye's position and the lock stay on this device. */
export const viewSettings = defineSettings({
  id: "view",
  scope: "device",
  version: 1,
  schema: z.object({
    view: z.enum(HIDDEN_VIEWS).default("hidden"),
    locked: z.boolean().default(false),
  }),
});
export type ViewDoc = z.infer<typeof viewSettings.schema>;
export const DEFAULT_VIEW_DOC: ViewDoc = { view: "hidden", locked: false };
