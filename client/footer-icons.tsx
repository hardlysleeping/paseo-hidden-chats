import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { PluginTheme, PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { PluginPopoverProps, PluginSidebarItemProps, WorkspaceRef } from "@getpaseo/plugin/client";
import { usePaseo, useSettings, useWorkspaces } from "@getpaseo/plugin/client";
import { SidebarFooterIcon, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import {
  DEFAULT_VIEW_DOC,
  HIDDEN_METADATA_KEY,
  type HiddenView,
  SETTINGS_SCREEN_ID,
  VIEW_LABELS,
  hasPin,
  isHiddenMetadata,
  isLocked,
  nextView,
  pinMatches,
  pinSettings,
  viewSettings,
} from "../shared/hidden";
import { pluginClient } from "./context";
import { EYE_SVG, LOCK_CLOSED_SVG, LOCK_OPEN_SVG } from "./icons";
import { domKeyOf, setNativeSidebarSource, startNativeSidebarDom } from "./native-sidebar";

const hiddenOnly = (item: PluginWorkspaceSnapshot) => isHiddenMetadata(item.metadata);

/**
 * The eye beside Archived: one click per stop — no hidden, mixed, hidden only. It filters the
 * app's own sidebar (rows carrying the hidden metadata tag are taken out or left in), and the
 * right-click menu on each chat gains "Hide chat"/"Show chat" above the native items.
 */
export function EyeFooterItem() {
  const viewState = useSettings(viewSettings);
  const pinState = useSettings(pinSettings);
  const hiddenChats = useWorkspaces({ where: hiddenOnly });
  const allChats = useWorkspaces();
  const paseo = usePaseo();
  const toast = useToast();

  const doc = viewState.status === "ready" ? viewState.values : DEFAULT_VIEW_DOC;
  const pin = pinState.status === "ready" ? pinState.values.pin : "";
  const locked = isLocked(doc, pin);
  const mode: HiddenView = locked ? "hidden" : doc.view;

  const refsByDomKey = useMemo(() => {
    const map = new Map<string, WorkspaceRef>();
    for (const ref of allChats) map.set(domKeyOf(ref), ref);
    return map;
  }, [allChats]);

  const hiddenKeys = useMemo(() => {
    const set = new Set<string>();
    for (const ref of hiddenChats) set.add(domKeyOf(ref));
    return set;
  }, [hiddenChats]);

  const toggleHidden = useCallback(
    async (domKey: string) => {
      const ref = refsByDomKey.get(domKey);
      if (!ref) return;
      const wasHidden = hiddenKeys.has(domKey);
      try {
        await paseo.workspaces.ref(ref).setMetadata({
          [HIDDEN_METADATA_KEY]: wasHidden ? null : true,
        });
        toast.show(wasHidden ? "Hidden tag removed" : "Chat hidden", { durationMs: 1600 });
      } catch {
        toast.error(wasHidden ? "Couldn't remove the hidden tag." : "Couldn't hide this chat.");
      }
    },
    [paseo, toast, refsByDomKey, hiddenKeys],
  );

  useEffect(() => {
    if (viewState.status !== "ready" || pinState.status !== "ready") return;
    setNativeSidebarSource({
      mode,
      hidden: hiddenKeys,
      refs: refsByDomKey,
      toggleHidden: (domKey) => void toggleHidden(domKey),
    });
  }, [mode, hiddenKeys, refsByDomKey, toggleHidden, viewState.status, pinState.status]);

  useEffect(() => startNativeSidebarDom(), []);

  const press = useCallback(
    async (next: HiddenView) => {
      if (viewState.status !== "ready") return;
      const saved = await viewState.save({ ...viewState.values, view: next }, viewState.revision);
      if (!saved) {
        toast.error("Couldn't change the hidden chats view.");
        return;
      }
      toast.show(`Hidden chats: ${VIEW_LABELS[next]}`, { durationMs: 1600 });
    },
    [viewState, toast],
  );

  if (viewState.status !== "ready" || pinState.status !== "ready") return null;
  if (locked) return null; // Locked: the hidden toggle disappears until the PIN comes back.
  const next = nextView(doc.view);
  const hiddenCount = hiddenChats.length;
  return (
    <SidebarFooterIcon
      icon={{ svg: EYE_SVG[doc.view] }}
      label={`Hidden chats: ${VIEW_LABELS[doc.view]} — click for ${VIEW_LABELS[next]}`}
      active={doc.view === "only"}
      badge={
        hiddenCount > 0
          ? {
              text: String(hiddenCount),
              tone: doc.view === "hidden" ? "default" : "accent",
              accessibilityLabel: `${hiddenCount} hidden`,
            }
          : undefined
      }
      onPress={() => void press(next)}
    />
  );
}

/** The lock beside the eye: when locked the popover asks for the PIN set in settings. */
export function LockFooterItem({ openPopover }: PluginSidebarItemProps) {
  const viewState = useSettings(viewSettings);
  const pinState = useSettings(pinSettings);
  const toast = useToast();

  const press = useCallback(async () => {
    if (viewState.status !== "ready" || pinState.status !== "ready") return;
    const has = hasPin(pinState.values.pin);
    const locked = isLocked(viewState.values, pinState.values.pin);
    if (locked || !has) {
      openPopover(LockPopover);
      return;
    }
    const saved = await viewState.save({ ...viewState.values, locked: true }, viewState.revision);
    if (saved) toast.show("Hidden chats locked", { durationMs: 1600 });
    else toast.error("Couldn't lock hidden chats.");
  }, [viewState, pinState, toast, openPopover]);

  if (viewState.status !== "ready" || pinState.status !== "ready") return null;
  const has = hasPin(pinState.values.pin);
  const locked = isLocked(viewState.values, pinState.values.pin);
  return (
    <SidebarFooterIcon
      icon={{ svg: locked ? LOCK_CLOSED_SVG : LOCK_OPEN_SVG }}
      label={locked ? "Unlock hidden chats" : has ? "Lock hidden chats" : "Lock hidden chats (set a PIN in settings first)"}
      active={locked}
      onPress={() => void press()}
    />
  );
}

function PopButton({
  theme,
  label,
  primary = false,
  disabled = false,
  onPress,
}: {
  theme: PluginTheme;
  label: string;
  primary?: boolean;
  disabled?: boolean;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={(state) => ({
        minHeight: 34,
        paddingHorizontal: 12,
        borderRadius: 6,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: primary ? theme.colors.accent : state.pressed ? theme.colors.surface2 : "transparent",
        borderWidth: primary ? 0 : 1,
        borderColor: theme.colors.border,
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <Text
        style={{
          color: primary ? theme.colors.accentForeground : theme.colors.foreground,
          fontSize: 13,
          fontWeight: "600",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function LockPopover({ theme, close }: PluginPopoverProps) {
  const viewState = useSettings(viewSettings);
  const pinState = useSettings(pinSettings);
  const toast = useToast();
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const client = pluginClient();

  if (viewState.status !== "ready" || pinState.status !== "ready") {
    const message =
      viewState.status === "error"
        ? viewState.error
        : pinState.status === "error"
          ? pinState.error
          : viewState.status === "invalid"
            ? viewState.error
            : pinState.status === "invalid"
              ? pinState.error
              : "Reading…";
    return (
      <View style={{ width: 280, padding: 14 }}>
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13, lineHeight: 18 }}>{message}</Text>
      </View>
    );
  }

  const doc = viewState.values;
  const pin = pinState.values.pin;
  const locked = isLocked(doc, pin);

  const unlock = async () => {
    if (!pinMatches(pin, input)) {
      setError("That PIN doesn't match.");
      return;
    }
    const saved = await viewState.save({ ...doc, locked: false }, viewState.revision);
    if (!saved) {
      setError("Couldn't unlock. Try again.");
      return;
    }
    toast.show("Hidden chats unlocked", { durationMs: 1600 });
    close();
  };

  const lock = async () => {
    const saved = await viewState.save({ ...doc, locked: true }, viewState.revision);
    if (!saved) {
      setError("Couldn't lock. Try again.");
      return;
    }
    toast.show("Hidden chats locked", { durationMs: 1600 });
    close();
  };

  if (!hasPin(pin)) {
    return (
      <View style={{ width: 280, padding: 14, gap: 10 }}>
        <Text style={{ color: theme.colors.foreground, fontSize: 13, lineHeight: 18 }}>
          The lock asks for a PIN. Set one in Hidden chats settings first — plain text, as you type it.
        </Text>
        <PopButton
          theme={theme}
          label="Open settings"
          primary
          onPress={() => {
            close();
            client?.openSettings(SETTINGS_SCREEN_ID);
          }}
        />
      </View>
    );
  }

  if (!locked) {
    return (
      <View style={{ width: 280, padding: 14, gap: 10 }}>
        <Text style={{ color: theme.colors.foreground, fontSize: 13, lineHeight: 18 }}>
          Lock the eye? The hidden chats toggle disappears until the PIN is entered.
        </Text>
        {error ? (
          <Text accessibilityRole="alert" style={{ color: theme.colors.statusDanger, fontSize: 12 }}>
            {error}
          </Text>
        ) : null}
        <PopButton theme={theme} label="Lock hidden chats" primary disabled={viewState.saving} onPress={() => void lock()} />
      </View>
    );
  }

  return (
    <View style={{ width: 280, padding: 14, gap: 10 }}>
      <Text style={{ color: theme.colors.foreground, fontSize: 13, lineHeight: 18 }}>
        The eye is locked. Enter the PIN to bring it back.
      </Text>
      <TextInput
        value={input}
        onChangeText={(text) => {
          setInput(text);
          if (error) setError(null);
        }}
        placeholder="PIN"
        placeholderTextColor={theme.colors.foregroundMuted}
        autoFocus
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel="PIN"
        onSubmitEditing={() => void unlock()}
        style={{
          minHeight: 36,
          paddingHorizontal: 10,
          borderRadius: 6,
          borderWidth: 1,
          borderColor: error ? theme.colors.statusDanger : theme.colors.border,
          color: theme.colors.foreground,
          fontSize: 14,
          backgroundColor: theme.colors.surface2,
        }}
      />
      {error ? (
        <Text accessibilityRole="alert" style={{ color: theme.colors.statusDanger, fontSize: 12 }}>
          {error}
        </Text>
      ) : null}
      <PopButton theme={theme} label="Unlock" primary disabled={viewState.saving} onPress={() => void unlock()} />
    </View>
  );
}
