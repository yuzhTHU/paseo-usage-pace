import { openExternalUrl, useRpc, useTranslation, type PluginPopoverProps, type PluginSidebarItemProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { tiboRpc, type ProviderUsage } from "../shared/contract";
import { postUrl, scheduleText } from "../shared/tibo";
import { messages } from "./i18n";
import { fontSizeFor } from "./fontSize";
import { useNow, useRitmoUsage } from "./useRitmo";
import { hoverText } from "./web";
import { announcementTime, endpoint, quoteParts, shortClock, weeklyResetInWindow } from "./announcementTime";

export function localTime(at: number, locale: string) {
  const date = new Date(at);
  if (!Number.isFinite(date.getTime())) return "";
  const offset = -date.getTimezoneOffset();
  const pad = (n: number) => String(Math.abs(n)).padStart(2, "0");
  const utc = `UTC${offset < 0 ? "-" : "+"}${pad(Math.trunc(offset / 60))}:${pad(offset % 60)}`;
  const clock = date.toLocaleString(locale, {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  });
  return `${clock}  ${Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""} (${utc})`;
}

const announcementKey = ["usage-pace", "tibo"] as const;

function useAnnouncement(now: number, provider?: ProviderUsage) {
  const usage = useRitmoUsage();
  const { locale } = useTranslation(messages);
  const zh = locale.startsWith("zh");
  const read = useRpc(tiboRpc);
  const { data, isError } = useQuery({
    queryKey: announcementKey, queryFn: () => read({}), refetchInterval: 30_000,
    staleTime: 15_000,
  });
  const post = data?.post && data.post.until > now ? data.post : null;
  const offline = isError || data?.offline;
  const range = post?.precision === "date" || post?.precision === "window";
  const completed = !!post && !post.banked && (post.completed ||
    (provider ? [provider] : usage.data?.providers ?? []).some(p => weeklyResetInWindow(post, p, now)));
  const label = completed ? (zh ? "重置已完成" : "Reset complete") : post?.banked
    ? (range ? (zh ? "重置卡发放窗口" : "Banked reset window") : (zh ? "预计发放重置卡" : "Banked reset"))
    : (range ? (zh ? "预计重置窗口" : "Reset window") : (zh ? "预计重置" : "Estimated reset"));
  const when = post ? scheduleText(post, at => localTime(at, locale), zh) : "";
  const status = [
    post?.inferred && (zh ? "时间为推算值" : "Inferred timing"),
    post?.source === "Codex Resets" && (zh ? "备用来源" : "Backup source"),
    offline && (zh ? "同步失败，显示缓存" : "Offline, showing cached data"),
  ].filter(Boolean).join("　");
  const posted = post ? (zh ? "发帖于 " : "Posted ") + localTime(post.at, locale) : "";
  const timing = post && announcementTime(post, now, zh);
  const hint = [`Tibo  ${label}`, when, status, posted].filter(Boolean).join("\n");
  return { zh, post, label, completed, timing, status, hint, offline, opened: data?.opened };
}

type Theme = PluginSidebarItemProps["theme"];

function AnnouncementPopover({ theme }: PluginPopoverProps) {
  const now = useNow();
  return <Announcement theme={theme} now={now} expanded />;
}

export function TiboBell({ theme, now, openPopover, mobile }: Pick<PluginSidebarItemProps, "theme" | "openPopover"> & {
  now: number; mobile?: boolean;
}) {
  const { hint, post, offline, opened, completed } = useAnnouncement(now);
  const markRead = useRpc(tiboRpc);
  const queries = useQueryClient();
  const [lastOpened, setLastOpened] = useState<string | null>(null);
  if (!post) return null;
  const size = mobile ? 44 : 24;
  const highlight = !completed && !offline && !opened && lastOpened !== post.eventId;
  const tip = hint;
  return (
    <Pressable
      ref={hoverText(tip)}
      accessibilityRole="button"
      accessibilityLabel={tip}
      onPress={(event) => {
        event.stopPropagation?.();
        openPopover(AnnouncementPopover);
        if (opened || lastOpened === post.eventId) return;
        setLastOpened(post.eventId);
        void markRead({ readEventId: post.eventId }).then(snapshot => {
          queries.setQueryData(announcementKey, snapshot);
        }).catch(error => {
          console.warn("Could not save read status", error);
          setLastOpened(current => current === post.eventId ? null : current);
        });
      }}
      style={({ pressed }) => ({
        width: size, height: size, alignItems: "center", justifyContent: "center",
        borderRadius: 6, backgroundColor: pressed ? theme.colors.surface2 : "transparent",
      })}
    >
      <Icon name="Bell" size={mobile ? 18 : 14} color={theme.colors.foregroundMuted} />
      {highlight && <View style={{
        position: "absolute", right: mobile ? 10 : 2, top: mobile ? 10 : 2,
        width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.statusSuccess,
      }} />}
    </Pressable>
  );
}

function WindowTimes({ start, end, now, zh, theme }: {
  start: number; end: number; now: number; zh: boolean; theme: Theme;
}) {
  const renderEnd = (at: number) => {
    const { clock, date, countdown } = endpoint(at, now, zh);
    return (
      <View style={{ alignItems: "center", gap: 3 }}>
        <Text style={{ color: theme.colors.foreground, fontSize: fontSizeFor(theme, "base") + 8,
          fontWeight: "600", fontVariant: ["tabular-nums"], letterSpacing: -0.5 }}>{clock}</Text>
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: fontSizeFor(theme, "sm") }}>{date}</Text>
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: fontSizeFor(theme, "sm"),
          fontVariant: ["tabular-nums"] }}>{countdown}</Text>
      </View>
    );
  };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6, gap: 12 }}>
      {renderEnd(start)}
      <View style={{ flex: 1, alignItems: "center" }}>
        <Icon name="ArrowRight" size={15} color={theme.colors.foregroundMuted} />
      </View>
      {renderEnd(end)}
    </View>
  );
}

export function Announcement({ theme, now, expanded, provider }: { theme: Theme; now: number; expanded?: boolean; provider?: ProviderUsage }) {
  const { post, zh, label, completed, timing, status, hint, offline } = useAnnouncement(now, provider);
  const muted = theme.colors.foregroundMuted;
  const sm = fontSizeFor(theme, "sm");
  const caption = expanded ? Math.max(11, sm - 1) : sm;
  if (!post || !timing) return expanded ? (
    <Text style={{ padding: 16, color: muted, fontSize: sm }}>{zh ? "暂无预告数据" : "No announcement available"}</Text>
  ) : null;
  return (
    <Pressable
      ref={hoverText(hint)}
      accessibilityRole="link"
      accessibilityLabel={[hint, post.quote, zh ? "查看 Tibo 原帖" : "View Tibo’s post"].filter(Boolean).join("\n")}
      onPress={() => void openExternalUrl(postUrl(post.id)).catch(console.warn)}
      style={({ pressed }) => ({
        paddingHorizontal: 16, paddingVertical: expanded ? 14 : 10, gap: 8,
        backgroundColor: pressed ? theme.colors.surface2 : "transparent",
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
        <Icon name={completed ? "Check" : "Bell"} size={14} color={offline && !completed ? muted : theme.colors.statusSuccess} />
        <Text style={{ fontSize: sm, color: completed ? theme.colors.statusSuccess : muted, flex: 1 }}>{label}</Text>
        <Text style={{ fontSize: sm, color: muted }}>{timing.zone}</Text>
      </View>
      {completed ? (
        timing.interval || timing.clock ? <Text style={{ color: muted, fontSize: sm }}>
          {zh ? "原预计 " : "Originally expected "}{timing.interval || timing.clock}
        </Text> : null
      ) : timing.interval && post.start != null ? (
        <View style={{ width: "100%", maxWidth: 320 }}>
          <WindowTimes start={post.start} end={post.until} now={now} zh={zh} theme={theme} />
        </View>
      ) : (
      <View style={{ flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", gap: 4 }}>
        <Text style={{ fontSize: fontSizeFor(theme, "base") + (expanded ? 4 : 0),
          flexShrink: 1,
          color: theme.colors.foreground, fontWeight: "600", fontVariant: ["tabular-nums"] }}>
          {timing.relative}
        </Text>
        {!!timing.clock && <Text style={{ fontSize: fontSizeFor(theme, "base"), color: muted }}>
          {zh ? `（${timing.clock}）` : `(${timing.clock})`}
        </Text>}
      </View>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 10, rowGap: 3 }}>
        {!!post.quote && (
          <Text numberOfLines={expanded ? 4 : 2} style={{ maxWidth: "100%", color: muted, fontSize: caption, lineHeight: caption + 6 }}>
            {"“"}{quoteParts(post.quote).map((part, i) =>
              part.bold ? <Text key={i} style={{ color: muted, fontWeight: "700" }}>{part.text}</Text> : part.text
            )}{"”"}
          </Text>
        )}
        <View style={{ flexDirection: "row", alignItems: "center", marginLeft: "auto", gap: 7 }}>
          <Text style={{ color: muted, fontSize: caption, lineHeight: caption + 6,
            textDecorationLine: "underline" }}>@Tibo</Text>
          <Text style={{ color: muted, fontSize: caption, lineHeight: caption + 6 }}>
            {shortClock(post.at, now)}
          </Text>
        </View>
      </View>
      {!!status && <Text style={{ color: muted, fontSize: sm }}>{status}</Text>}
    </Pressable>
  );
}
