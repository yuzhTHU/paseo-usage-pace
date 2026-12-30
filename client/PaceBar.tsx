import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { View } from "react-native";
import { paceColor } from "../shared/pace";

// Barra del consumo RIMANENTE (come una batteria): parte piena a sinistra e si svuota verso
// lo zero man mano che consumi (richiesta dell'utente, 15 novembre 2026).
// La lineetta nera sta dove dovresti avere ancora a quel punto della finestra se consumassi
// in modo uniforme: 100 meno il tempo trascorso.
// Colore secondo il ritmo (shared/pace.ts, paceColor): verde fino alla lineetta, giallo
// appena la supera, rosso oltre RED_START punti di eccesso.
// Strati sulla traccia, tutti ancorati a sinistra:
// - pieno: tutto il rimanente reale, nel colore del ritmo;
// - svantaggio (hai MENO rimanente della lineetta): il tratto mancante fino alla lineetta,
//   stesso colore ma attenuato.
type Theme = PluginScreenProps["theme"];

const MARKER_WIDTH = 1.5;

/**
 * Attenua leggermente la saturazione dei colori HSL del ritmo per integrarsi con la palette
 * sobria di Paseo, mantenendo la transizione continua verde -> ambra -> rosso.
 */
export function softenPaceColor(color: string): string {
  const match = /^hsl\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)%\s*,\s*(\d+(?:\.\d+)?)%\s*\)$/.exec(
    color,
  );
  if (!match) return color;
  const rawHue = Number(match[1]);
  const rawSat = Number(match[2]);
  const rawLight = Number(match[3]);
  // Sposta leggermente il verde puro (142) verso uno smeraldo piu' raffinato (152).
  const hue = rawHue >= 135 ? Math.round(rawHue + 10) : Math.round(rawHue);
  const satScale = rawHue >= 80 ? 0.64 : 0.74;
  const sat = Math.round(rawSat * satScale);
  const light = Math.round(Math.min(50, Math.max(42, rawLight)));
  return `hsl(${hue}, ${sat}%, ${light}%)`;
}

interface PaceBarProps {
  /** Percentuale consumata, da 0 a 100. */
  usedPct: number;
  /** Tempo trascorso della finestra, da 0 a 100. Null se non si conosce il reset. */
  elapsedPct: number | null;
  theme: Theme;
  height?: number;
  quota?: { ticks: number[]; left: number };
}

function PaceBar({ usedPct, elapsedPct, theme, height = 6, quota }: PaceBarProps) {
  const remaining = 100 - Math.min(100, Math.max(0, usedPct));
  const hasPace = elapsedPct !== null;
  const paceRemaining = hasPace ? 100 - (elapsedPct as number) : 0;
  const clampedMarker = Math.min(99, Math.max(1, paceRemaining));
  const deficit = hasPace && remaining < paceRemaining;
  const solidEnd = remaining;
  const markerOvershoot = height <= 5 ? 1 : 1.5;
  // Senza orario di rinnovo non c'e' un ritmo: resta il verde.
  const color = hasPace
    ? softenPaceColor(paceColor(100 - remaining - (elapsedPct as number)))
    : theme.colors.statusSuccess;

  return (
    <View style={{ flex: 1, height, justifyContent: "center" }}>
      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height,
          borderRadius: height / 2,
          overflow: "hidden",
          backgroundColor: theme.colors.border,
        }}
      >
        {deficit ? (
          <View
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `${remaining}%`,
              width: `${paceRemaining - remaining}%`,
              backgroundColor: color,
              opacity: 0.25,
            }}
          />
        ) : null}
        <View
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            width: `${solidEnd}%`,
            borderRadius: height / 2,
            backgroundColor: color,
          }}
        />
        {quota && quota.left > 0.01 ? (
          <View style={{ position: "absolute", left: 0, width: `${quota.left}%`, height,
            backgroundColor: theme.colors.statusWarning, borderTopLeftRadius: height / 2,
            borderBottomLeftRadius: height / 2, borderRightWidth: 1.5, borderRightColor: theme.colors.surface1 }} />
        ) : null}
        {quota?.ticks.map(x => (
          <View key={x} style={{ position: "absolute", left: `${x}%`, width: 2, height,
            backgroundColor: theme.colors.surface1 }} />
        ))}
      </View>
      {hasPace ? (
        <View
          style={{
            position: "absolute",
            top: -markerOvershoot,
            height: height + markerOvershoot * 2,
            width: MARKER_WIDTH,
            left: `${clampedMarker}%`,
            marginLeft: -MARKER_WIDTH / 2,
            borderRadius: MARKER_WIDTH / 2,
            backgroundColor: theme.colors.foreground,
            opacity: 0.45,
          }}
        />
      ) : null}
    </View>
  );
}

export { PaceBar };
