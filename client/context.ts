import type { PluginClientContext } from "@getpaseo/plugin/client";

let current: PluginClientContext | null = null;

export function setPluginClient(client: PluginClientContext): void {
  current = client;
}

export function pluginClient(): PluginClientContext | null {
  return current;
}
