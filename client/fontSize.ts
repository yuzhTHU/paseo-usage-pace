import type { PluginSidebarItemProps } from "@getpaseo/plugin/client";

// The 0.18 SDK predates the optional typography scale on newer hosts.
export function fontSizeFor(theme: PluginSidebarItemProps["theme"], size: "sm" | "base") {
  const current = theme as typeof theme & { fontSize?: Partial<Record<"sm" | "base", number>> };
  return current.fontSize?.[size] ?? (size === "sm" ? 12 : 14);
}
