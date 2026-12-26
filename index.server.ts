import type { PluginServerContext } from "@getpaseo/plugin/server";
import { pinSettings } from "./shared/hidden";

export default function contribute(server: PluginServerContext) {
  server.registerSettings(pinSettings);
  return () => {};
}
