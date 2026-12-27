import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HIDDEN_METADATA_KEY,
  HIDDEN_VIEWS,
  VIEW_LABELS,
  hasPin,
  isHiddenMetadata,
  isLocked,
  nextView,
  pinMatches,
  filteredOutKeys,
  workspaceKeyFromContextMenuTestId,
  workspaceKeyFromMenuItemTestId,
  pinSettings,
  showsChat,
  viewSettings,
} from "../shared/hidden.ts";
import { EYE_SVG, LOCK_CLOSED_SVG, LOCK_OPEN_SVG } from "../client/icons.ts";

test("the eye walks no hidden, mixed, hidden only, and back", () => {
  assert.deepEqual([...HIDDEN_VIEWS], ["hidden", "revealed", "only"]);
  assert.deepEqual(VIEW_LABELS, { hidden: "Exclude hidden chats", revealed: "All chats", only: "Hidden chats only" });
  assert.equal(nextView("hidden"), "revealed");
  assert.equal(nextView("revealed"), "only");
  assert.equal(nextView("only"), "hidden");
});

test("each view shows or hides the tagged chats", () => {
  // No hidden: hidden chats are put away.
  assert.equal(showsChat("hidden", true), false);
  assert.equal(showsChat("hidden", false), true);
  // Mixed: hidden chats are mixed in with the rest.
  assert.equal(showsChat("revealed", true), true);
  assert.equal(showsChat("revealed", false), true);
  // Hidden only: only the hidden chats show.
  assert.equal(showsChat("only", true), true);
  assert.equal(showsChat("only", false), false);
});

test("the hidden tag is the workspace metadata key holding true", () => {
  assert.equal(HIDDEN_METADATA_KEY, "paseo-hidden-chats.hidden");
  assert.equal(isHiddenMetadata({ [HIDDEN_METADATA_KEY]: true }), true);
  assert.equal(isHiddenMetadata({ [HIDDEN_METADATA_KEY]: false }), false);
  assert.equal(isHiddenMetadata({ [HIDDEN_METADATA_KEY]: "yes" }), false);
  assert.equal(isHiddenMetadata({ "other.key": true }), false);
  assert.equal(isHiddenMetadata({}), false);
});

test("a PIN is plain text, trimmed, and never matches when unset", () => {
  assert.equal(hasPin(""), false);
  assert.equal(hasPin("   "), false);
  assert.equal(hasPin("1234"), true);
  assert.equal(pinMatches("1234", "1234"), true);
  assert.equal(pinMatches("1234", " 1234 "), true);
  assert.equal(pinMatches("1234", "1235"), false);
  assert.equal(pinMatches("", ""), false);
  assert.equal(pinMatches("  ", "  "), false);
});

test("the lock only takes effect when a PIN is set", () => {
  assert.equal(isLocked({ view: "hidden", locked: true }, "1234"), true);
  assert.equal(isLocked({ view: "hidden", locked: true }, ""), false);
  assert.equal(isLocked({ view: "hidden", locked: false }, "1234"), false);
});

test("settings schemas supply complete defaults", () => {
  assert.deepEqual(viewSettings.schema.parse({}), { view: "hidden", locked: false });
  assert.deepEqual(pinSettings.schema.parse({}), { pin: "" });
  assert.equal(viewSettings.scope, "device");
  assert.equal(pinSettings.scope, "host");
  assert.equal(viewSettings.schema.safeParse({ view: "nope" }).success, false);
  assert.equal(pinSettings.schema.safeParse({ pin: "x".repeat(201) }).success, false);
});

test("each eye stop has its own self-contained svg glyph, distinct from the lock", () => {
  const eyeSet = new Set(HIDDEN_VIEWS.map((view) => EYE_SVG[view]));
  assert.equal(eyeSet.size, 3);
  for (const svg of [...Object.values(EYE_SVG), LOCK_CLOSED_SVG, LOCK_OPEN_SVG]) {
    assert.match(svg, /^<svg /);
    assert.match(svg, /<\/svg>$/);
    assert.ok(!/script/i.test(svg));
  }
  assert.ok(EYE_SVG.revealed !== EYE_SVG.hidden);
  assert.ok(LOCK_CLOSED_SVG !== LOCK_OPEN_SVG);
});

test("the row filter takes away exactly what the view hides", () => {
  const hidden = ["a:1", "b:2"];
  const all = ["a:1", "b:2", "c:3"];
  // No hidden: the tagged rows are taken out.
  assert.deepEqual(filteredOutKeys("hidden", hidden, all), ["a:1", "b:2"]);
  // Mixed: nothing is taken out.
  assert.deepEqual(filteredOutKeys("revealed", hidden, all), []);
  // Hidden only: every untagged row is taken out.
  assert.deepEqual(filteredOutKeys("only", hidden, all), ["c:3"]);
});

test("the app's menu test ids give back the workspace key", () => {
  const key = "d3b6f4a0-1111-4222-8333-9444aaaa5555:ws-9f2c";
  assert.equal(workspaceKeyFromContextMenuTestId(`sidebar-workspace-context-menu-${key}`), key);
  assert.equal(workspaceKeyFromMenuItemTestId(`sidebar-workspace-menu-rename-${key}`), key);
  assert.equal(workspaceKeyFromMenuItemTestId(`sidebar-workspace-menu-copy-path-${key}`), key);
  assert.equal(workspaceKeyFromMenuItemTestId(`sidebar-workspace-menu-mark-as-unread-${key}`), key);
  assert.equal(workspaceKeyFromMenuItemTestId(`sidebar-workspace-menu-open-folder-${key}`), key);
  assert.equal(workspaceKeyFromMenuItemTestId(`sidebar-workspace-menu-labels-${key}`), key);
  assert.equal(workspaceKeyFromMenuItemTestId("sidebar-workspace-menu-"), null);
  assert.equal(workspaceKeyFromMenuItemTestId("sidebar-workspace-row-srv:ws"), null);
  assert.equal(workspaceKeyFromContextMenuTestId("sidebar-workspace-context-menu-"), null);
});
