import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { PluginTheme, PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import type { PluginPopoverProps, PluginSidebarItemProps, WorkspaceRef } from "@getpaseo/plugin/client";
import { useSettings, useWorkspaces } from "@getpaseo/plugin/client";
import { SidebarFooterIcon, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import {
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
import { useToggleHidden } from "./toggle-hidden";
import { isMobile, useControlsActive } from "./mobile-sidebar";

const hiddenOnly = (item: PluginWorkspaceSnapshot) => isHiddenMetadata(item.metadata);

/** Paseo puts these same footer actions in More on phones. */
export function EyeFooterItem() {
  const viewState = useSettings(viewSettings);
  const pinState = useSettings(pinSettings);
  const hiddenChats = useWorkspaces({ where: hiddenOnly });
  const active = useControlsActive();
  const toast = useToast();

  const press = useCallback(
    async (next: HiddenView) => {
      if (viewState.status !== "ready") return;
      const saved = await viewState.save({ ...viewState.values, view: next }, viewState.revision);
      if (!saved) {
        toast.error("Couldn't change the hidden chats view.");
        return;
      }
      toast.show(`Chat visibility: ${VIEW_LABELS[next]}`, { durationMs: 1600 });
    },
    [viewState, toast],
  );

  if (viewState.status !== "ready" || pinState.status !== "ready") return null;
  if (!active) return null;
  const doc = viewState.values;
  const locked = isLocked(doc, pinState.values.pin);

  const next = nextView(doc.view);
  const hiddenCount = hiddenChats.length;
  const icon = locked ? null : (
    <SidebarFooterIcon
      icon={{ svg: EYE_SVG[doc.view] }}
      label={`Chat visibility: ${VIEW_LABELS[doc.view]}. Switch to ${VIEW_LABELS[next]}.`}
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
  if (isMobile) return icon;
  return (
    <>
      <DesktopFilter mode={locked ? "hidden" : doc.view} hiddenChats={hiddenChats} />
      {icon}
    </>
  );
}

function DesktopFilter({ mode, hiddenChats }: { mode: HiddenView; hiddenChats: readonly WorkspaceRef[] }) {
  const allChats = useWorkspaces();
  const toggleHidden = useToggleHidden();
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

  useEffect(() => {
    setNativeSidebarSource({
      mode,
      hidden: hiddenKeys,
      refs: refsByDomKey,
      toggleHidden: (domKey) => {
        const ref = refsByDomKey.get(domKey);
        if (ref) void toggleHidden(ref, hiddenKeys.has(domKey));
      },
    });
  }, [mode, hiddenKeys, refsByDomKey, toggleHidden]);

  useEffect(() => startNativeSidebarDom(), []);

  return null;
}

/** The lock beside the eye: when locked the popover asks for the PIN set in settings. */
export function LockFooterItem({ openPopover }: PluginSidebarItemProps) {
  const viewState = useSettings(viewSettings);
  const pinState = useSettings(pinSettings);
  const toast = useToast();

  const active = useControlsActive();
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

  if (!active || viewState.status !== "ready" || pinState.status !== "ready") return null;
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
          Set a PIN in Hidden Chats settings to lock the visibility toggle. The host stores it in plain text.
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
          Lock the visibility toggle? Hidden chats will stay out of this sidebar until you unlock it.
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
        Enter your PIN to unlock the visibility toggle and restore your previous view.
      </Text>
      <TextInput
        value={input}
        onChangeText={(text) => {
          setInput(text);
          if (error) setError(null);
        }}
        secureTextEntry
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
