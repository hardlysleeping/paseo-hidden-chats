import { useState, useSyncExternalStore } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import {
  useHosts,
  useSettings,
  useWorkspace,
  useWorkspaces,
  type PluginSidebarViewProps,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";
import { FlatList } from "@getpaseo/plugin/client/ui";
import { isHiddenMetadata, isLocked, pinSettings, showsChat, viewSettings } from "../shared/hidden";
import { pluginClient } from "./context";
import { useToggleHidden } from "./toggle-hidden";

export const MOBILE_VIEW_ID = "hidden-chats";
export const isMobile = Platform.OS === "ios" || Platform.OS === "android";

// The default phone sidebar cannot be filtered. Don't offer a misleading lock there.
function subscribe(listener: () => void) {
  const stop = isMobile ? pluginClient()?.sidebarView.subscribe(listener) : undefined;
  return () => {
    void stop?.();
  };
}

function controlsActive() {
  return !isMobile || !!pluginClient()?.sidebarView.isActive(MOBILE_VIEW_ID);
}

export function useControlsActive() {
  return useSyncExternalStore(subscribe, controlsActive);
}

type RowProps = Pick<PluginSidebarViewProps, "navigation" | "theme"> & {
  reference: WorkspaceRef;
  selected: boolean;
  host?: string;
};

function WorkspaceRow({ reference, selected, host, navigation, theme }: RowProps) {
  const workspace = useWorkspace(reference);
  const toggle = useToggleHidden();
  const [saving, setSaving] = useState(false);
  if (!workspace) return null;

  const hidden = isHiddenMetadata(workspace.metadata);
  const title = workspace.title || workspace.name;
  const detail = [host, workspace.projectDisplayName, workspace.indicatorLabel].filter(Boolean).join(" · ");
  const action = hidden ? "Show chat" : "Hide chat";
  const change = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await toggle(reference, hidden);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, busy: saving }}
      accessibilityLabel={[title, hidden && "Hidden", detail].filter(Boolean).join(", ")}
      accessibilityHint={`Long press to ${action.toLowerCase()}`}
      disabled={saving}
      onPress={() => navigation.openWorkspace(reference)}
      onLongPress={() => void change()}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: 12,
        paddingVertical: 6,
        gap: 8,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: selected || pressed ? theme.colors.surface2 : "transparent",
        opacity: saving ? 0.6 : 1,
      })}
    >
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: theme.colors.foreground, fontSize: 14 }}>
          {title}
        </Text>
        {detail ? (
          <Text numberOfLines={1} style={{ color: theme.colors.foregroundMuted, fontSize: 12 }}>
            {detail}
          </Text>
        ) : null}
      </View>
      {hidden ? <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12 }}>Hidden</Text> : null}
    </Pressable>
  );
}

export function MobileSidebar({ active, navigation, theme }: PluginSidebarViewProps) {
  const view = useSettings(viewSettings);
  const pin = useSettings(pinSettings);
  const hosts = useHosts();
  // Never apply a saved Mixed or Hidden only view until the lock can be checked.
  const mode =
    view.status === "ready" && pin.status === "ready" && !isLocked(view.values, pin.values.pin)
      ? view.values.view
      : "hidden";
  const rows = useWorkspaces({
    where: (item) => showsChat(mode, isHiddenMetadata(item.metadata)),
    orderBy: ["lastPromptAt", "desc"],
  });
  const unavailable = [view.status, pin.status].some((status) => status === "error" || status === "invalid");
  const message = (text: string) => (
    <Text style={{ color: theme.colors.foregroundMuted, padding: 12, fontSize: 13 }}>{text}</Text>
  );
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      {unavailable ? message("Can't read Hidden Chats settings. Only untagged chats are shown.") : null}
      <FlatList
        style={{ flex: 1 }}
        data={rows}
        keyExtractor={(item) => item.key}
        renderItem={({ item }) => (
          <WorkspaceRow
            reference={item}
            selected={item.key === active.workspace?.key}
            host={hosts.length > 1 ? hosts.find((h) => h.serverId === item.hostId)?.label : undefined}
            navigation={navigation}
            theme={theme}
          />
        )}
        ListEmptyComponent={message(mode === "only" ? "No hidden chats" : "No visible chats")}
      />
    </View>
  );
}
