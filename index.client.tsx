import type { PluginClientContext } from "@getpaseo/plugin/client";
import { openExternalUrl } from "@getpaseo/plugin/client";
import { Platform } from "react-native";
import { postUrl } from "./shared/tibo";
import { RitmoView } from "./client/RitmoView";
import { RitmoFooterItem, RitmoMobileItem } from "./client/RitmoFooterItem";
import { messages } from "./client/i18n";

// I titoli sono messaggi tradotti (PluginText): l'app li mostra nella lingua corrente.
export default function contribute(client: PluginClientContext) {
  client.addScreen({ id: "ritmo", title: messages.message("screen.title"), Component: RitmoView });
  const title = messages.message("footer.title");
  // Phones use the visible Plugins section above the workspace list.
  const native = Platform.OS === "android" || Platform.OS === "ios";
  client.addSidebarHeaderItem({
    id: "ritmo-mobile",
    title,
    Component: (props) => native || props.layout.compact ? <RitmoMobileItem {...props} /> : null,
  });
  if (!native) {
    client.addSidebarFooterItem({
      id: "ritmo",
      title,
      Component: (props) => props.layout.compact ? null : <RitmoFooterItem {...props} />,
    });
  }
  client.addCommandCenterItem({
    id: "open-ritmo",
    title: messages.message("command.open"),
    icon: "Gauge",
    context: "workspace",
    onSelect({ openScreen }) {
      openScreen({ screenId: "ritmo" });
    },
  });
  return client.onNotificationOpen(async ({ event }) => {
    const id = event.data?.postId;
    if (typeof id === "string" && /^\d{15,20}$/.test(id)) await openExternalUrl(postUrl(id));
  });
}
