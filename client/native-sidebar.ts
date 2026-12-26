import { Platform } from "react-native";
import type { WorkspaceRef } from "@getpaseo/plugin/client";
import {
  type HiddenView,
  filteredOutKeys,
  workspaceKeyFromContextMenuTestId,
  workspaceKeyFromMenuItemTestId,
} from "../shared/hidden";
import { EYE_SVG } from "./icons";

/**
 * The native sidebar is owned by the app: no plugin hook filters its rows or adds a row-menu
 * item. So both things happen at the DOM the app and the plugin share (the desktop/web client):
 *
 *   - the eye filter is a stylesheet that takes the tagged rows out of the list;
 *   - "Hide chat"/"Show chat" is one row put on top of the app's own workspace menu, cloned from
 *     a native item so it keeps the app's look. The app's own items are left in place.
 *
 * Every lookup is defensive: a missing element means nothing happens, never an error in the app.
 */

const web = Platform.OS === "web";

const STYLE_ID = "paseo-hidden-chats-filter";
const ITEM_MARK = "data-paseo-hidden-chats-item";
const ROW_TESTID_PREFIX = "sidebar-workspace-row-";
const MENU_ITEM_TESTID_PREFIX = "sidebar-workspace-menu-";

// The slice of the DOM this file touches; the plugin compiles without the DOM lib.
type DomNode = any;
type DomDoc = any;

function domDoc(): DomDoc | null {
  if (!web) return null;
  const doc = (globalThis as { document?: DomDoc }).document;
  return doc ?? null;
}

/** The app keys its rows by `${serverId}:${workspaceId}`. */
export function domKeyOf(ref: { hostId: string; id: string }): string {
  return `${ref.hostId}:${ref.id}`;
}

export interface NativeSidebarSource {
  /** The eye's effective stop (already accounting for the lock). */
  mode: HiddenView;
  /** domKeys of chats carrying the hidden tag. */
  hidden: ReadonlySet<string>;
  /** Every workspace the plugin can see, by domKey. */
  refs: ReadonlyMap<string, WorkspaceRef>;
  toggleHidden(domKey: string): void;
}

let source: NativeSidebarSource | null = null;
let installed = false;
let observer: DomNode = null;
let pendingScan: DomNode = null;

/* ------------------------------------------------------------------ row filter */

function escapeAttr(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function applyFilter(): void {
  const doc = domDoc();
  if (!doc) return;
  let style: DomNode = doc.getElementById(STYLE_ID);
  if (!style) {
    if (!source) return;
    style = doc.createElement("style");
    style.id = STYLE_ID;
    (doc.head ?? doc.documentElement).appendChild(style);
  }
  if (!source) {
    style.textContent = "";
    return;
  }
  const hideKeys = filteredOutKeys(source.mode, [...source.hidden], [...source.refs.keys()]);
  const rules = hideKeys.map(
    (key) => `[data-testid="${ROW_TESTID_PREFIX}${escapeAttr(key)}"]{display:none!important}`,
  );
  // A section whose every row is taken out would leave a bare heading; fold it away too.
  try {
    const pinned: DomNode = doc.querySelector('[data-testid="sidebar-pinned-section"]');
    if (pinned) {
      const rows = Array.from(pinned.querySelectorAll(`[data-testid^="${ROW_TESTID_PREFIX}"]`)) as DomNode[];
      const hideSet = new Set(hideKeys);
      const keys = rows.map((row) => String(row.getAttribute("data-testid") ?? "").slice(ROW_TESTID_PREFIX.length));
      if (keys.length > 0 && keys.every((key) => hideSet.has(key))) {
        rules.push('[data-testid="sidebar-pinned-section"]{display:none!important}');
      }
    }
  } catch {
    // no pinned section to fold
  }
  const next = rules.join("\n");
  if (style.textContent !== next) style.textContent = next;
}

/* ------------------------------------------------------------------ menu item */

function keyForSurface(surface: DomNode): string | null {
  const testId: string = surface.getAttribute("data-testid") ?? "";
  const fromContext = workspaceKeyFromContextMenuTestId(testId);
  if (fromContext) return fromContext;
  const item = surface.querySelector(`[data-testid^="${MENU_ITEM_TESTID_PREFIX}"]`);
  if (!item) return null;
  return workspaceKeyFromMenuItemTestId(item.getAttribute("data-testid") ?? "");
}

function luminanceOf(color: string): number | null {
  const match = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(color);
  if (!match) return null;
  const [r, g, b] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** Same hover fill the native rows use (theme surface2): a faint lift on whatever the surface is. */
function hoverFill(surface: DomNode, doc: DomDoc): string {
  try {
    const computed = doc.defaultView.getComputedStyle(surface).backgroundColor;
    const lum = luminanceOf(computed);
    if (lum !== null && lum < 0.5) return "rgba(255,255,255,0.08)";
  } catch {
    // fall through
  }
  return "rgba(0,0,0,0.26)";
}

/** Give the glyph the same stroke and size the native icons use in this menu. */
function withNativeStyle(svg: string, old: DomNode): string {
  const width = old.getAttribute("width") ?? "16";
  const height = old.getAttribute("height") ?? "16";
  const stroke = old.getAttribute("stroke") ?? "currentColor";
  const strokeWidth = old.getAttribute("stroke-width") ?? "1.5";
  return svg
    .replace("<svg ", `<svg width="${width}" height="${height}" `)
    .replace(
      'fill="none" stroke="currentColor" stroke-width="2"',
      `fill="none" stroke="${stroke}" stroke-width="${strokeWidth}"`,
    );
}

/** One native-looking item, cloned from a plain item of the same menu. */
function buildItem(item: DomNode, hidden: boolean, domKey: string, surface: DomNode, doc: DomDoc): DomNode {
  const clone: DomNode = item.cloneNode(true);
  const label = hidden ? "Show chat" : "Hide chat";
  const originalText = String(item.textContent ?? "").trim();

  // The label is the deepest element holding exactly the item's text.
  let labelEl: DomNode = null;
  for (const el of Array.from(clone.querySelectorAll("*")) as DomNode[]) {
    if (originalText.length > 0 && String(el.textContent ?? "").trim() === originalText) labelEl = el;
  }
  if (labelEl) labelEl.textContent = label;
  else clone.textContent = label;

  const oldSvg: DomNode = clone.querySelector("svg");
  if (oldSvg) {
    // Hide chat carries the crossed-out eye; Show chat the open one.
    oldSvg.outerHTML = withNativeStyle(EYE_SVG[hidden ? "revealed" : "hidden"], oldSvg);
  }

  clone.setAttribute(ITEM_MARK, "true");
  clone.setAttribute("data-menu-item", "true");
  clone.setAttribute("aria-label", label);
  clone.setAttribute("tabindex", "-1");
  clone.removeAttribute("data-menu-disabled");
  clone.removeAttribute("data-testid");
  clone.removeAttribute("id");

  const fill = hoverFill(surface, doc);
  const enter = () => {
    clone.style.backgroundColor = fill;
  };
  const leave = () => {
    clone.style.backgroundColor = "";
  };
  clone.addEventListener("mouseenter", enter);
  clone.addEventListener("mouseleave", leave);
  clone.addEventListener("focus", enter);
  clone.addEventListener("blur", leave);

  clone.addEventListener("click", (event: DomNode) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    try {
      source?.toggleHidden(domKey);
    } catch {
      // a failed write is reported by the source's own toast
    }
    closeMenu(surface, doc);
  });

  return clone;
}

function pickTemplateItem(items: DomNode[]): DomNode | null {
  const rename: DomNode = items.find((el: DomNode) =>
    String(el.getAttribute("data-testid") ?? "").startsWith(`${MENU_ITEM_TESTID_PREFIX}rename-`),
  );
  if (rename) return rename;
  const plain: DomNode = items.find(
    (el: DomNode) => !el.hasAttribute("aria-haspopup") && !el.hasAttribute("aria-checked"),
  );
  return plain ?? items[0] ?? null;
}

function scanMenus(): void {
  const doc = domDoc();
  if (!doc || !source) return;
  let surfaces: DomNode[];
  try {
    surfaces = Array.from(doc.querySelectorAll('[data-menu-surface="true"]')) as DomNode[];
  } catch {
    return;
  }
  for (const surface of surfaces) {
    try {
      if (surface.querySelector(`[${ITEM_MARK}="true"]`)) continue;
      const domKey = keyForSurface(surface);
      if (!domKey || !source.refs.has(domKey)) continue;
      const items = Array.from(surface.querySelectorAll('[data-menu-item="true"]')) as DomNode[];
      const template = pickTemplateItem(items);
      if (!template || !template.parentNode) continue;
      const row = buildItem(template, source.hidden.has(domKey), domKey, surface, doc);
      // The item goes above every native item; the clone source may be further down.
      const first = items[0];
      const anchor = first && first.parentNode === template.parentNode ? first : template;
      template.parentNode.insertBefore(row, anchor);
    } catch {
      // one odd menu never stops the others
    }
  }
}

function scheduleScan(): void {
  if (!web || pendingScan !== null) return;
  const win = (globalThis as { window?: DomNode }).window ?? (globalThis as DomNode);
  const timer = (win.setTimeout ?? setTimeout) as (fn: () => void, ms: number) => DomNode;
  pendingScan = timer(() => {
    pendingScan = null;
    scanMenus();
    applyFilter(); // the rows may have just mounted; re-check whether a section is now empty
  }, 0);
}

function closeMenu(surface: DomNode, doc: DomDoc): void {
  try {
    const win = doc.defaultView;
    const rect = surface.getBoundingClientRect();
    const corners: Array<[number, number]> = [
      [6, 6],
      [Math.max(6, win.innerWidth - 6), 6],
      [6, Math.max(6, win.innerHeight - 6)],
      [Math.max(6, win.innerWidth - 6), Math.max(6, win.innerHeight - 6)],
    ];
    for (const [x, y] of corners) {
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) continue;
      const el: DomNode = doc.elementFromPoint(x, y);
      if (!el || surface.contains(el)) continue;
      // The app's backdrop is a full-screen button: clicking it is the menu's own close path.
      const backdrop: DomNode = typeof el.closest === "function" ? el.closest('[role="button"]') : el;
      if (backdrop && !surface.contains(backdrop)) {
        backdrop.click();
        if (!doc.contains(surface)) return;
      }
    }
    // Fallback: the overlay's Escape key.
    const fake = new win.KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      keyCode: 27,
      which: 27,
      bubbles: true,
      cancelable: true,
    });
    (doc.activeElement ?? doc.body).dispatchEvent(fake);
  } catch {
    // never throw into the app
  }
}

/* ------------------------------------------------------------------ lifecycle */

function startObserver(doc: DomDoc): void {
  try {
    const win = doc.defaultView;
    const Observer = win?.MutationObserver;
    if (!Observer) return;
    observer = new Observer(() => {
      if (!pendingScan) scheduleScan();
    });
    observer.observe(doc.documentElement, { childList: true, subtree: true });
  } catch {
    observer = null;
  }
}

/** Keeps the row filter and the menu item in step with the eye; called from the eye's render. */
export function setNativeSidebarSource(next: NativeSidebarSource): void {
  if (!web) return;
  source = next;
  applyFilter();
  scheduleScan();
}

/** Installs the DOM hooks once the eye is on screen; returns a cleanup. */
export function startNativeSidebarDom(): () => void {
  const doc = domDoc();
  if (!doc || installed) return () => {};
  installed = true;
  startObserver(doc);
  applyFilter();
  scanMenus();
  return () => {
    installed = false;
    try {
      observer?.disconnect();
    } catch {
      // nothing to disconnect
    }
    observer = null;
    source = null;
    pendingScan = null;
    try {
      doc.getElementById(STYLE_ID)?.remove();
    } catch {
      // the style may already be gone
    }
  };
}
