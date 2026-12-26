import type { PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import { useWorkspaces, type PluginWorkspaceRowBadgeItemProps } from "@getpaseo/plugin/client";
import { WorkspaceRowBadge } from "@getpaseo/plugin/client/ui";
import { isHiddenMetadata } from "../shared/hidden";
import { EYE_SVG } from "./icons";

const hiddenOnly = (item: PluginWorkspaceSnapshot) => isHiddenMetadata(item.metadata);

/** A quiet "Hidden" mark on the native row's meta line, so a mixed-in hidden chat reads as one. */
export function HiddenRowBadge({ workspaceId }: PluginWorkspaceRowBadgeItemProps) {
  const hidden = useWorkspaces({ where: hiddenOnly });
  const tagged = hidden.filter((ref) => ref.id === workspaceId).length > 0;

  if (!tagged) return null;
  return (
    <WorkspaceRowBadge
      icon={{ svg: EYE_SVG.hidden }}
      label="Hidden"
      tone="muted"
      accessibilityLabel="Hidden chat"
    />
  );
}
