import { useCallback } from "react";
import { usePaseo, type WorkspaceRef } from "@getpaseo/plugin/client";
import { useToast } from "@getpaseo/plugin/client/ui";
import { HIDDEN_METADATA_KEY } from "../shared/hidden";

export function useToggleHidden() {
  const paseo = usePaseo();
  const toast = useToast();
  return useCallback(
    async (ref: WorkspaceRef, wasHidden: boolean) => {
      try {
        await paseo.workspaces.ref(ref).setMetadata({
          [HIDDEN_METADATA_KEY]: wasHidden ? null : true,
        });
        toast.show(wasHidden ? "Hidden tag removed" : "Chat hidden", { durationMs: 1600 });
      } catch {
        toast.error(wasHidden ? "Couldn't remove the hidden tag." : "Couldn't hide this chat.");
      }
    },
    [paseo, toast],
  );
}
