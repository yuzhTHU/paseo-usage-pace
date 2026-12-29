import type { PluginServerContext } from "@getpaseo/plugin/server";
import { watchTibo } from "./server/tibo";
import { tiboRpc } from "./shared/contract";
import { paintReportRpc, ritmoConfigGetRpc, ritmoConfigSetRpc, ritmoUsageRpc } from "./shared/contract";
import { fetchRitmoUsage } from "./server/usage";
import { getRitmoConfig, setRitmoConfig } from "./server/config";

export default function contribute(server: PluginServerContext) {
  const monitor = watchTibo(server.notifications);
  server.handle(tiboRpc, ({ readEventId }) => {
    if (readEventId) monitor.markRead(readEventId);
    return monitor.snapshot();
  });
  server.handle(ritmoUsageRpc, (input) => fetchRitmoUsage(input.force ?? false));
  server.handle(ritmoConfigGetRpc, () => getRitmoConfig());
  server.handle(ritmoConfigSetRpc, (input) => setRitmoConfig(input));
  server.handle(paintReportRpc, ({ report }) => {
    console.log(`[pillola] ${report}`);
    return {};
  });
  return monitor.stop;
}
