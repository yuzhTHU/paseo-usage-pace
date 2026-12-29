import type { PluginSidebarItemProps } from "@getpaseo/plugin/client";
import { useTranslation } from "@getpaseo/plugin/client";
import { Icon, SidebarRow } from "@getpaseo/plugin/client/ui";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { TiboBell, localTime } from "./Tibo";
import { hoverText } from "./web";
import { formatRemaining, paceFor } from "../shared/pace";
import { messages } from "./i18n";
import { PaceBar } from "./PaceBar";
import { fontSizeFor } from "./fontSize";
import {
  pickFooterWindow,
  useNow,
  useRitmoConfig,
  useRitmoRefresh,
  useRitmoUsage,
  windowTag,
} from "./useRitmo";

// Riga compatta in fondo alla sidebar: logo del provider scelto, barra del RIMANENTE della
// finestra scelta con la lineetta del ritmo, percentuale rimasta e, accanto, quanto manca al
// rinnovo (es. "1h 18m"). Il tocco sulla scritta a destra alterna il tempo che manca e l'orario
// del rinnovo; il tocco su icona e barra apre la schermata completa.
// La finestra si sceglie nella schermata completa.
// Misure dalla scala 4/8/12/16: margini 16, gap 12, barra 8, tocco alto almeno 44.
// Non usa SidebarRow: il suo slot "trailing" non si allarga, quindi la barra restava corta
// e il testo usciva dal bordo destro (screenshot dell'utente del 15 novembre 2026).
const ICON_SIZE = 14;
const BAR_HEIGHT = 4;

const SHORT_WINDOW_SEC = 24 * 60 * 60;

/**
 * Orario del rinnovo nella lingua dell'app. Finestre brevi (fino a 24 ore, come la sessione da
 * 5 ore): solo l'ora, il giorno e' ovvio. Finestre lunghe (settimanali): con il giorno.
 */
function formatResetClock(resetsAt: string, durationSec: number | null, locale: string): string {
  const reset = new Date(resetsAt);
  const time = reset.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  if (durationSec !== null && durationSec <= SHORT_WINDOW_SEC) return time;
  const day = reset.toLocaleDateString(locale, { weekday: "short" });
  return `${day} ${time}`;
}

export function RitmoMobileItem({ theme, openScreen, openPopover, currentScreen }: PluginSidebarItemProps) {
  const { locale } = useTranslation(messages);
  const now = useNow();
  return (
    <SidebarRow
      icon="Gauge"
      label={locale?.startsWith("zh") ? "用量详情" : "Usage"}
      active={currentScreen?.screenId === "ritmo"}
      onPress={() => openScreen({ screenId: "ritmo" })}
      trailing={<TiboBell theme={theme} now={now} openPopover={openPopover} mobile />}
    />
  );
}

function RitmoFooterItem({ theme, layout, openScreen, openPopover }: PluginSidebarItemProps) {
  const { t, locale } = useTranslation(messages);
  const usage = useRitmoUsage();
  const { config } = useRitmoConfig();
  const now = useNow(30_000);
  const { refresh } = useRitmoRefresh();
  const [showClock, setShowClock] = useState(false);

  const choice = pickFooterWindow(usage.data?.providers ?? [], config);
  const win = choice?.window ?? null;
  const used = win?.usedPct ?? null;
  const pace =
    win && used !== null
      ? paceFor(Math.max(0, used), win.durationSec ?? 0, win.resetsAt, now)
      : null;
  // Si mostra quanto RIMANE (la barra si svuota), non quanto e' stato consumato.
  const remainingPct = used === null ? null : Math.round(Math.max(0, 100 - used));
  const remainingLabel = remainingPct === null ? t("common.noData") : `${remainingPct}%`;
  const providerName = choice?.provider.name ?? t("footer.fallbackProvider");

  let detail = "";
  if (win && used !== null) {
    if (!win.resetsAt) detail = windowTag(win);
    else if (showClock) {
      detail = t("footer.atTime", {
        time: formatResetClock(win.resetsAt, win.durationSec, locale),
      });
    } else detail = formatRemaining(win.resetsAt, now);
  }

  const labelFontSize = fontSizeFor(theme, "sm");
  const detailFontSize = Math.max(11, labelFontSize - 1);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("footer.label", {
        provider: providerName,
        remaining:
          remainingPct === null
            ? t("common.noData")
            : t("common.remaining", { percent: remainingPct }),
      })}
      onPress={() => {
        openScreen({ screenId: "ritmo" });
        // Il refresh parte senza await: non ritarda la schermata.
        refresh();
      }}
      style={({ pressed }) => ({
        alignSelf: "stretch",
        marginHorizontal: 8,
        marginBottom: 4,
        paddingHorizontal: 8,
        paddingVertical: layout.compact ? 10 : 6,
        borderRadius: 8,
        gap: 6,
        backgroundColor: pressed ? theme.colors.surface2 : "transparent",
      })}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {choice?.provider.iconSvg ? (
            <Icon
              icon={{ svg: choice.provider.iconSvg }}
              size={ICON_SIZE}
              color={theme.colors.foregroundMuted}
            />
          ) : (
            <Icon name="Gauge" size={ICON_SIZE} color={theme.colors.foregroundMuted} />
          )}
          <Text
            numberOfLines={1}
            style={{
              fontSize: labelFontSize,
              lineHeight: 16,
              fontWeight: "500",
              fontVariant: ["tabular-nums"],
              color: theme.colors.foreground,
            }}
          >
            {remainingLabel}
          </Text>
          <TiboBell theme={theme} now={now} openPopover={openPopover} />
        </View>
        {detail ? (
          <Pressable
            accessibilityRole="button"
            ref={hoverText(win?.resetsAt ? localTime(Date.parse(win.resetsAt), locale) : "")}
            accessibilityLabel={showClock ? t("footer.showRemaining") : t("footer.showClock")}
            hitSlop={6}
            onPress={(event) => {
              event.stopPropagation?.();
              setShowClock((value) => !value);
              refresh();
            }}
            style={({ pressed }) => ({
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: detailFontSize,
                lineHeight: 16,
                fontVariant: ["tabular-nums"],
                color: theme.colors.foregroundMuted,
              }}
            >
              {detail}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <View style={{ flexDirection: "row" }}>
        <PaceBar
          usedPct={used ?? 0}
          elapsedPct={pace?.elapsedPct ?? null}
          theme={theme}
          height={BAR_HEIGHT}
        />
      </View>
    </Pressable>
  );
}

export { RitmoFooterItem };
