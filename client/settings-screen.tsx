import { useCallback, useMemo, useState } from "react";
import { Platform, View } from "react-native";
import type { PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import { useSettings, useWorkspaces, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import {
  SettingsAction,
  SettingsCard,
  SettingsInput,
  SettingsRow,
  SettingsSection,
  useToast,
} from "@getpaseo/plugin/client/ui";
import {
  VIEW_LABELS,
  isHiddenMetadata,
  isLocked,
  pinSettings,
  viewSettings,
} from "../shared/hidden";

const hiddenOnly = (item: PluginWorkspaceSnapshot) => isHiddenMetadata(item.metadata);

export function HiddenChatsSettingsScreen({ theme }: PluginSurfaceProps) {
  const pinState = useSettings(pinSettings);
  const viewState = useSettings(viewSettings);
  const hiddenChats = useWorkspaces({ where: hiddenOnly });
  const toast = useToast();
  const [draft, setDraft] = useState<string | null>(null);

  const pinReady = pinState.status === "ready";
  const currentPin = pinReady ? pinState.values.pin : "";
  const pending = draft === null ? currentPin : draft.trim();
  const dirty = pinReady && pending !== currentPin;

  const savePin = useCallback(async () => {
    if (!pinReady) return;
    const saved = await pinState.save({ ...pinState.values, pin: pending }, pinState.revision);
    if (!saved) return;
    setDraft(null);
    toast.show(pending ? "PIN saved" : "PIN cleared", { durationMs: 1600 });
  }, [pinState, pinReady, pending, toast]);

  const eyeHint = useMemo(() => {
    if (viewState.status !== "ready") return "…";
    const locked = viewState.values.locked;
    return `${VIEW_LABELS[viewState.values.view]} on this device · lock ${locked ? "engaged" : "open"}`;
  }, [viewState]);

  const lockHint = useMemo(() => {
    if (viewState.status !== "ready" || pinState.status !== "ready") return "…";
    if (!isLocked(viewState.values, pinState.values.pin)) return "Open — the eye is shown";
    return "Locked — the eye is hidden until the PIN is entered";
  }, [viewState, pinState]);

  return (
    <View style={{ flex: 1 }}>
      <SettingsSection title="PIN">
        <SettingsCard>
          {pinReady ? (
            <>
              <SettingsInput
                label="PIN"
                hint="Plain text, asked when unlocking the eye on this host. Empty means no PIN, so the lock can't be opened."
                initialValue={pinState.values.pin}
                placeholder="Type a PIN"
                onChangeText={setDraft}
                disabled={pinState.saving}
                error={pinState.saveError}
              />
              <SettingsAction
                label="PIN"
                actionLabel={pinState.saving ? "Saving…" : "Save PIN"}
                disabled={pinState.saving || !dirty}
                onPress={() => void savePin()}
              />
            </>
          ) : (
            <>
              <SettingsRow
                label="PIN"
                hint={pinState.status === "loading" ? "Reading…" : "The stored setting is not readable."}
                error={pinState.status === "loading" ? null : pinState.error}
              />
              {pinState.status === "invalid" ? (
                <SettingsAction
                  label="PIN recovery"
                  actionLabel="Reset PIN"
                  onPress={() => {
                    setDraft(null);
                    void pinState.reset();
                  }}
                />
              ) : null}
              {pinState.status === "error" ? (
                <SettingsAction label="PIN retry" actionLabel="Try again" onPress={() => void pinState.reload()} />
              ) : null}
            </>
          )}
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title="Hidden chats">
        <SettingsCard>
          {Platform.OS !== "web" ? (
            <SettingsRow
              label="Phone sidebar"
              hint="Choose Hidden Chats in Settings → Sidebar → Sidebar view. Long press a chat to hide or show it. The default sidebar shows all chats, even when locked."
            />
          ) : null}
          <SettingsRow label="Eye" hint={eyeHint} />
          <SettingsRow label="Lock" hint={lockHint} />
          <SettingsRow label="Hidden chats" hint={`${hiddenChats.length} tagged hidden`} />
        </SettingsCard>
      </SettingsSection>
    </View>
  );
}
