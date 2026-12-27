import type { PluginClientContext } from "@getpaseo/plugin/client";
import { setPluginClient } from "./client/context";
import { EyeFooterItem, LockFooterItem } from "./client/footer-icons";
import { isMobile, MOBILE_VIEW_ID, MobileSidebar } from "./client/mobile-sidebar";
import { HiddenRowBadge } from "./client/row-badge";
import { HiddenChatsSettingsScreen } from "./client/settings-screen";
import { EYE_SVG } from "./client/icons";
import { SETTINGS_SCREEN_ID } from "./shared/hidden";

export default function contribute(client: PluginClientContext) {
  setPluginClient(client);
  const cleanups = [
    client.addSettingsScreen({
      id: SETTINGS_SCREEN_ID,
      title: "Hidden chats",
      icon: "EyeOff",
      Component: HiddenChatsSettingsScreen,
    }),
    isMobile
      ? client.addSidebarView({
          id: MOBILE_VIEW_ID,
          title: "Hidden Chats",
          description: "Long press a workspace to hide or show it. Open More for the visibility toggle and PIN lock.",
          Component: MobileSidebar,
        })
      : client.addWorkspaceRowBadgeItem({
          id: "hidden",
          title: "Hidden",
          icon: { svg: EYE_SVG.hidden },
          Component: HiddenRowBadge,
        }),
    client.addSidebarFooterIcon({ id: "eye", title: "Chat visibility toggle", Component: EyeFooterItem }),
    client.addSidebarFooterIcon({ id: "lock", title: "Hidden chats PIN lock", Component: LockFooterItem }),
    client.addCommandCenterItem({
      id: "settings",
      title: "Hidden chats: settings",
      icon: "EyeOff",
      context: "global",
      onSelect({ openSettings }) {
        openSettings(SETTINGS_SCREEN_ID);
      },
    }),
  ];
  return () => {
    for (const cleanup of cleanups) void cleanup();
  };
}
