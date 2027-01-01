import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import { Pressable, Text, View } from "react-native";
import type { UsageWindow } from "../shared/contract";
import { quotaPlan } from "../shared/quota";
import { formatRemaining } from "../shared/pace";

const fmt = (n: number) => +n.toFixed(1) || "<0.1";

export function quotaView(week: UsageWindow, round: UsageWindow, trial: number,
  now: number, locale: string, theme: PluginScreenProps["theme"],
  manual: number | undefined, setManual: (value?: number) => void) {
  const measured = week.quota;
  const ratio = manual ?? (measured?.stable ? measured.median : trial);
  const plan = quotaPlan(week, round, now, ratio);
  if (!plan) return;
  const zh = locale.startsWith("zh");
  const { need, required, available, slack, left } = plan;
  const variable = manual == null && measured && !measured.stable;
  const source = manual != null ? (zh ? "手动设置" : "manual")
    : measured ? (zh ? "根据最近使用情况估算" : "estimated from recent usage")
    : (zh ? "社区估计值" : "community estimate");
  const warning = required > available || (slack < 18000000 && required > 0);
  const time = slack < 60000 ? "<1m" : formatRemaining(new Date(now + slack).toISOString(), now);
  const outcome = required > available
    ? (zh ? `至少浪费 ${fmt(left)}%` : `≥ ${fmt(left)}% wasted`)
    : required === 0 ? (zh ? "本轮可用完" : "Fits now")
    : warning ? (zh ? `末轮仅 ${time}` : `${time} last window`)
    : (zh ? "来得及" : "On track");
  const count = variable
    ? `${fmt((100 - week.usedPct!) / measured.high)}–${fmt((100 - week.usedPct!) / measured.low)}`
    : fmt(need);
  const { foregroundMuted, foreground, statusWarning, statusSuccess, border, surface2, surface1 } = theme.colors;
  const tone = warning ? statusWarning : statusSuccess;
  const small = { fontSize: 12, lineHeight: 18, color: foregroundMuted };
  const button = (label: string, action: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={action}
      style={({ pressed }) => ({ minWidth: 30, paddingHorizontal: 6, height: 28, justifyContent: "center",
        alignItems: "center", borderRadius: 6, backgroundColor: pressed ? border : "transparent" })}>
      <Text style={{ ...small, color: foreground, fontSize: label.length === 1 ? 16 : 12 }}>{label}</Text>
    </Pressable>
  );
  return {
    bar: variable ? undefined : plan,
    line: (compact: boolean, open: boolean, toggle: () => void) => compact ? (
      <Text accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={toggle}
        style={{ ...small, alignSelf: "stretch", textAlign: "center", paddingVertical: 13,
          backgroundColor: open ? surface2 : "transparent", borderRadius: 6 }}>
        {zh ? `约 ${count} 轮用完周额度` : `≈ ${count} × 5h to use weekly quota`}
        {!variable && <Text style={{ color: tone, fontWeight: "500" }}>  {outcome}</Text>}
        {open ? (zh ? "  收起 ▴" : "  Hide ▴") : (zh ? "  详情 ▾" : "  Details ▾")}
      </Text>
    ) : (
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={4}
        onPress={toggle}
        style={({ pressed }) => ({ justifyContent: "center", minHeight: 24,
          alignSelf: "center", maxWidth: "100%", borderRadius: 6, paddingHorizontal: 4,
          backgroundColor: pressed || open ? surface2 : "transparent" })}>
        <View pointerEvents="none" style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <Text style={{ ...small, flexShrink: 1 }}>
            {zh ? "约 " : "≈ "}
            <Text style={{ color: foreground, fontWeight: "600", fontVariant: ["tabular-nums"] }}>
              {count}{zh ? " 轮" : " × 5h"}
            </Text>
            {zh ? "用完周额度" : " to use weekly quota"}
          </Text>
          {!variable && <View style={{ borderRadius: 10, overflow: "hidden", paddingHorizontal: 7, paddingVertical: 1 }}>
            <View style={{ position: "absolute", inset: 0, backgroundColor: tone, opacity: 0.1 }} />
            <Text style={{ ...small, color: tone, fontWeight: "500" }}>{outcome}</Text>
          </View>}
          <Icon name={open ? "ChevronUp" : "ChevronDown"} size={14} color={foregroundMuted} />
        </View>
      </Pressable>
    ),
    details: () => (
      <View style={{ gap: 8, padding: 12, borderRadius: 10, backgroundColor: surface2 }}>
        {!variable && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center",
          justifyContent: "space-between", gap: 6 }}>
          <Text style={small}>{zh ? "5h 重置次数" : "5h resets"}</Text>
          <Text style={{ ...small, color: foreground, fontWeight: "500" }}>
            {zh ? `还需 ${required} 次  /  最多 ${available} 次` : `${required} needed  /  ${available} available`}
          </Text>
        </View>}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
          <Text style={small}>
            {zh ? "每轮占周额度" : "Weekly share per 5h"}
            {zh ? `（${source}）` : ` (${source})`}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {manual != null && button(zh ? "自动" : "Auto", () => setManual(undefined))}
            {variable ? <>
              <Text style={{ ...small, color: foreground }}>{fmt(measured.low)}–{fmt(measured.high)}%</Text>
              {button(zh ? "手动调整" : "Adjust", () => setManual(measured.median))}
            </> : <View style={{ flexDirection: "row", alignItems: "center", borderRadius: 7,
              backgroundColor: surface1, borderWidth: 1, borderColor: border }}>
              {button("−", () => setManual(Math.max(1, Math.round(ratio) - 1)))}
              <Text style={{ ...small, minWidth: 42, textAlign: "center", color: foreground }}>{fmt(ratio)}%</Text>
              {button("+", () => setManual(Math.round(ratio) + 1))}
            </View>}
          </View>
        </View>
      </View>
    ),
  };
}
