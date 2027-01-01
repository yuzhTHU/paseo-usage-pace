import { fontSizeFor } from "./fontSize";
import { Announcement, localTime } from "./Tibo";
import { hoverText } from "./web";
import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { useTranslation } from "@getpaseo/plugin/client";
import { Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import type {
  ProviderProblem,
  ProviderUsage,
  RitmoError,
  UsageWindow,
} from "../shared/contract";
import { formatRemaining, paceColor, paceFor } from "../shared/pace";
import { messages } from "./i18n";
import { PaceBar, softenPaceColor } from "./PaceBar";
import { pairFor } from "../shared/quota";
import { quotaView } from "./Quota";
import {
  pickFooterWindow,
  useNow,
  useRitmoConfig,
  useRitmoRefresh,
  useRitmoUsage,
  windowTag,
  type SaveError,
} from "./useRitmo";

// Schermata completa: una scheda per ogni provider configurato (logo, nome, piano) con tutte
// le sue finestre di consumo. Il segnaposto a destra di ogni finestra sceglie quale mostrare
// nella barra in fondo alla sidebar.
// Scala delle misure: 4/8/12/16/24. Schede con margine 16, stacco fra schede 24,
// stacco fra finestre 24, gap interno di una finestra 8.
// Tutto il testo viene dalle traduzioni (client/i18n.ts). Il server manda solo codici.
type Props = Pick<PluginScreenProps, "theme" | "layout">;
type Theme = PluginScreenProps["theme"];

const ERROR_KEY = {
  not_installed: "error.not_installed",
  timeout: "error.timeout",
  command_failed: "error.command_failed",
  bad_output: "error.bad_output",
} as const satisfies Record<RitmoError["code"], string>;

const PROBLEM_KEY = {
  rate_limited: "problem.rate_limited",
  expired: "problem.expired",
  rejected: "problem.rejected",
  no_quota: "problem.no_quota",
  unavailable: "problem.unavailable",
  read_failed: "problem.read_failed",
} as const satisfies Record<ProviderProblem, string>;

const SAVE_ERROR_KEY = {
  invalid_file: "config.invalid_file",
  invalid_input: "config.invalid_input",
  write_failed: "config.write_failed",
  save_failed: "common.saveFailed",
} as const satisfies Record<SaveError, string>;

/** Orario del rinnovo con giorno abbreviato, nella lingua dell'app. */
function formatClock(resetsAt: string, locale: string): string {
  return new Date(resetsAt).toLocaleString(locale, {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function PinButton({
  pinned,
  label,
  onPress,
  theme,
}: {
  pinned: boolean;
  label: string;
  onPress: () => void;
  theme: Theme;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: pinned }}
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        width: 28,
        height: 28,
        borderRadius: 6,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pinned || pressed ? theme.colors.surface2 : "transparent",
      })}
    >
      <Icon
        name="Pin"
        size={14}
        color={pinned ? theme.colors.foreground : theme.colors.foregroundMuted}
      />
    </Pressable>
  );
}

function WindowBlock({
  quota,
  bar,
  win,
  now,
  theme,
  pinned,
  onPin,
  showDivider,
}: {
  win: UsageWindow;
  quota?: ReturnType<typeof quotaView>;
  bar?: NonNullable<ReturnType<typeof quotaView>>["bar"];
  now: number;
  theme: Theme;
  pinned: boolean;
  onPin: () => void;
  showDivider: boolean;
}) {
  const { t, locale } = useTranslation(messages);
  const zh = locale.startsWith("zh");
  const used = win.usedPct === null ? null : Math.max(0, win.usedPct);
  const pace = used === null ? null : paceFor(used, win.durationSec ?? 0, win.resetsAt, now);
  const resetLine = win.resetsAt
    ? t("card.resetIn", {
        remaining: formatRemaining(win.resetsAt, now),
        clock: formatClock(win.resetsAt, locale),
      })
    : t("card.resetUnknown");
  const paceText =
    pace && pace.diffPct !== null && pace.elapsedPct !== null
      ? pace.diffPct <= 0
        ? t("card.aheadOfPace", {
            percent: Math.round(-pace.diffPct),
            elapsed: Math.round(pace.elapsedPct),
          })
        : t("card.behindPace", {
            percent: Math.round(pace.diffPct),
            elapsed: Math.round(pace.elapsedPct),
          })
      : null;
  const [compact, setCompact] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const quotaLine = quota?.line(compact, expanded, () => setExpanded(value => !value));
  const remaining = win.resetsAt ? formatRemaining(win.resetsAt, now) : "";
  const shortReset = !zh || !remaining ? resetLine : remaining === "0m" ? "即将重置"
    : remaining.replace(/ 0[hm]$/, "").replace(" ", "").replace("d", "天")
        .replace("h", "小时").replace("m", "分钟") + "后重置";
  const paceTone = pace && pace.diffPct !== null ? softenPaceColor(paceColor(pace.diffPct)) : null;

  return (
    <View
      style={{
        paddingHorizontal: 16,
        paddingVertical: 14,
        gap: 8,
        ...(showDivider
          ? { borderTopWidth: 1, borderTopColor: theme.colors.border }
          : null),
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            color: theme.colors.foreground,
            fontSize: fontSizeFor(theme, "base"),
            lineHeight: 20,
            fontWeight: "500",
          }}
        >
          {zh ? win.label.replace(/\bWeekly$/i, "每周") : win.label}
        </Text>
        <Text
          style={{
            color: theme.colors.foreground,
            fontSize: 13,
            lineHeight: 20,
            fontWeight: "600",
            fontVariant: ["tabular-nums"],
          }}
        >
          {used === null
            ? t("common.noData")
            : t("common.remaining", { percent: Math.round(Math.max(0, 100 - used)) })}
        </Text>
        <PinButton
          pinned={pinned}
          theme={theme}
          onPress={onPin}
          label={
            pinned
              ? t("card.pinShown", { label: win.label })
              : t("card.pinShow", { label: win.label })
          }
        />
      </View>
      <View style={{ flexDirection: "row" }}>
        <PaceBar
          quota={bar}
          usedPct={used ?? 0}
          elapsedPct={pace?.elapsedPct ?? null}
          theme={theme}
          height={6}
        />
      </View>
      <View
        onLayout={quota ? e => setCompact(e.nativeEvent.layout.width < (zh ? 490 : 680)) : undefined}
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Text ref={hoverText(win.resetsAt ? localTime(Date.parse(win.resetsAt), locale) : "")}
          style={{ color: theme.colors.foregroundMuted, fontSize: 12, lineHeight: 16,
            flex: quota && !compact ? 1 : undefined }}>
          {shortReset}
        </Text>
        {!compact && quotaLine}
        {paceText && paceTone ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6,
            flex: quota && !compact ? 1 : undefined, justifyContent: "flex-end" }}>
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: paceTone,
              }}
            />
            <Text
              style={{
                color: paceTone,
                fontSize: 12,
                lineHeight: 16,
                fontWeight: "500",
                fontVariant: ["tabular-nums"],
              }}
            >
              {zh ? paceText.split("（")[0] : paceText}
            </Text>
          </View>
        ) : null}
      </View>
      {compact && quotaLine}
      {expanded && quota?.details()}
    </View>
  );
}

function ReadingAge({ readingAt }: { readingAt: string }) {
  const { locale } = useTranslation(messages);
  const now = useNow(1_000);
  const seconds = Math.floor((now - Date.parse(readingAt)) / 1_000);
  if (!Number.isFinite(seconds) || seconds < -1) return <>&mdash;</>;
  if (locale.startsWith("zh")) {
    if (seconds < 60) return <>刚刚</>;
    if (seconds < 3600) return <>{Math.floor(seconds / 60)} 分钟前</>;
    if (seconds < 86400) return <>{Math.floor(seconds / 3600)} 小时前</>;
    return <>{Math.floor(seconds / 86400)} 天前</>;
  }
  if (seconds < 60) return <>{Math.max(0, seconds)}s ago</>;
  if (seconds < 3600) return <>{Math.floor(seconds / 60)}min ago</>;
  if (seconds < 86400) return <>{Math.floor(seconds / 3600)}h ago</>;
  return <>{Math.floor(seconds / 86400)}day ago</>;
}

function ProviderCard({
  provider,
  now,
  theme,
  pinnedWindowId,
  onPin,
  onRefresh,
  refreshing,
}: {
  provider: ProviderUsage;
  now: number;
  theme: Theme;
  pinnedWindowId: string | null;
  onPin: (windowId: string) => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const { t, locale } = useTranslation(messages);
  const [ratios, setRatios] = useState<Record<string, number | undefined>>({});
  const adjust = (id: string) => (value?: number) => setRatios(prev => ({ ...prev, [id]: value }));
  const trial = /codex|openai/i.test(provider.name) && /plus/i.test(provider.plan ?? "") ? 16 : 25;
  const rounds = new Map<string, ReturnType<typeof quotaView>>();
  const weeks = new Map<string, ReturnType<typeof quotaView>>();
  for (const week of provider.windows) {
    // Cached readings remain usable until either reset, checked by quotaPlan.
    const round = pairFor(week, provider.windows);
    if (!round) continue;
    const id = week.id;
    const view = quotaView(week, round, trial, now, locale, theme, ratios[id], adjust(id));
    rounds.set(round.id, view);
    weeks.set(id, view);
  }
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface1,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 11,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border,
        }}
      >
        {provider.iconSvg ? (
          <Icon icon={{ svg: provider.iconSvg }} size={18} color={theme.colors.foreground} />
        ) : (
          <Icon name="Gauge" size={18} color={theme.colors.foreground} />
        )}
        <Text
          numberOfLines={1}
          style={{
            flexShrink: 1,
            color: theme.colors.foreground,
            fontSize: 15,
            lineHeight: 20,
            fontWeight: "600",
          }}
        >
          {provider.name}
        </Text>
        {provider.plan ? (
          <View
            style={{
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 6,
              backgroundColor: theme.colors.surface2,
            }}
          >
            <Text
              style={{
                color: theme.colors.foregroundMuted,
                fontSize: 11,
                lineHeight: 14,
                fontWeight: "500",
              }}
            >
              {provider.plan}
            </Text>
          </View>
        ) : null}
        <Text
          numberOfLines={1}
          style={{ marginLeft: "auto", color: theme.colors.foregroundMuted, fontSize: 12 }}
        >
          {provider.readingAt ? <ReadingAge readingAt={provider.readingAt} /> : "\u2014"}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("actions.refresh")}
          accessibilityState={{ disabled: refreshing }}
          disabled={refreshing}
          onPress={onRefresh}
          hitSlop={8}
          style={({ pressed }) => ({
            width: 28,
            height: 28,
            borderRadius: 6,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: pressed ? theme.colors.surface2 : "transparent",
            opacity: refreshing ? 0.4 : 1,
          })}
        >
          <Icon name="RefreshCw" size={14} color={theme.colors.foregroundMuted} />
        </Pressable>
      </View>
      {/^(codex|openai)(:|$)/i.test(provider.id) || /^codex\b/i.test(provider.name) ? (
        <Announcement theme={theme} now={now} provider={provider} />
      ) : null}
      {provider.problem ? (
        <View
          style={{
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: provider.windows.length === 0 ? 12 : 0,
          }}
        >
          <Text style={{ color: theme.colors.statusWarning, fontSize: 12, lineHeight: 18 }}>
            {provider.showingLastReading
              ? `${t(PROBLEM_KEY[provider.problem])} ${t("problem.lastReading")}`
              : t(PROBLEM_KEY[provider.problem])}
          </Text>
        </View>
      ) : null}
      {provider.windows.length === 0 ? (
        <View style={{ paddingHorizontal: 16, paddingVertical: 14 }}>
          <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13, lineHeight: 18 }}>
            {t("card.noWindows")}
          </Text>
        </View>
      ) : (
        provider.windows.map((win, index) => (
          <WindowBlock
            quota={rounds.get(win.id)}
            bar={weeks.get(win.id)?.bar}
            key={win.id}
            win={win}
            now={now}
            theme={theme}
            pinned={pinnedWindowId === win.id}
            onPin={() => onPin(win.id)}
            showDivider={index > 0}
          />
        ))
      )}
    </View>
  );
}

function Notice({ title, text, theme, action }: { title: string; text: string; theme: Theme; action?: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface1,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        gap: 10,
      }}
    >
      <Text style={{ color: theme.colors.foreground, fontSize: 15, lineHeight: 20, fontWeight: "600" }}>
        {title}
      </Text>
      <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13, lineHeight: 18 }}>{text}</Text>
      {action}
    </View>
  );
}

export function RitmoView({ theme, layout, embedded = false }: Props & { embedded?: boolean }) {
  const { t } = useTranslation(messages);
  const usage = useRitmoUsage();
  const { refresh, refreshing } = useRitmoRefresh();
  const { config, save, saveError } = useRitmoConfig();
  const now = useNow();

  const pad = layout.compact ? 16 : 24;
  const data = usage.data ?? null;
  const providers = data?.providers ?? [];
  const choice = pickFooterWindow(providers, config);

  const retryButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("common.retryLabel")}
      onPress={refresh}
      style={({ pressed }) => ({
        alignSelf: "flex-start",
        minHeight: 34,
        justifyContent: "center",
        paddingHorizontal: 14,
        borderRadius: 8,
        backgroundColor: theme.colors.surface2,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Text style={{ color: theme.colors.foreground, fontSize: 13, lineHeight: 18, fontWeight: "500" }}>
        {t("common.retry")}
      </Text>
    </Pressable>
  );

  let body: ReactNode;
  if (providers.length > 0) {
    body = (
      <>
        {providers.map((provider) => (
          <ProviderCard
            key={provider.id}
            provider={provider}
            now={now}
            theme={theme}
            pinnedWindowId={choice?.provider.id === provider.id ? choice.window.id : null}
            onPin={(windowId) => save({ footer: { providerId: provider.id, windowId } })}
            onRefresh={refresh}
            refreshing={refreshing}
          />
        ))}
        {data?.stale && data.error ? (
          <Text style={{ color: theme.colors.statusWarning, fontSize: 12, lineHeight: 18 }}>
            {t(ERROR_KEY[data.error.code])}
          </Text>
        ) : null}
        {saveError ? (
          <Text style={{ color: theme.colors.statusDanger, fontSize: 12, lineHeight: 18 }}>
            {t(SAVE_ERROR_KEY[saveError])}
          </Text>
        ) : null}
        <View style={{ paddingHorizontal: 4, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
            <View style={{ width: 14, height: 18, alignItems: "center", justifyContent: "center" }}>
              <View
                style={{
                  width: 2,
                  height: 10,
                  borderRadius: 1,
                  backgroundColor: theme.colors.foreground,
                  opacity: 0.45,
                }}
              />
            </View>
            <Text style={{ flex: 1, color: theme.colors.foregroundMuted, fontSize: 12, lineHeight: 18 }}>
              {t("explain.bar")}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
            <View style={{ width: 14, height: 18, alignItems: "center", justifyContent: "center" }}>
              <Icon name="Pin" size={13} color={theme.colors.foregroundMuted} />
            </View>
            <Text style={{ flex: 1, color: theme.colors.foregroundMuted, fontSize: 12, lineHeight: 18 }}>
              {choice
                ? t("explain.pinNow", {
                    provider: choice.provider.name,
                    window: windowTag(choice.window),
                  })
                : t("explain.pin")}
            </Text>
          </View>
        </View>
      </>
    );
  } else if (usage.isPending) {
    body = (
      <Notice title={t("state.loadingTitle")} text={t("state.loadingText")} theme={theme} />
    );
  } else {
    body = (
      <Notice
        title={t("state.errorTitle")}
        text={data?.error ? t(ERROR_KEY[data.error.code]) : t("state.errorText")}
        theme={theme}
        action={retryButton}
      />
    );
  }

  // Dentro il popover della pillola Paseo gestisce scorrimento e margini: niente ScrollView.
  if (embedded) return <View style={{ gap: 16 }}>{body}</View>;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.surface0 }}
      contentContainerStyle={{ padding: pad, alignItems: "center" }}
    >
      <View style={{ width: "100%", maxWidth: 760, gap: 16 }}>{body}</View>
    </ScrollView>
  );
}
