import React, { useState } from "react";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop, Line } from "react-native-svg";
import { colors } from "@/theme";

/** Score-ramp color shared with the web palette intent (red → amber → teal → green). */
export function rampColor(v: number): string {
  if (v >= 0.85) return colors.success;
  if (v >= 0.7) return "#0e7490";
  if (v >= 0.5) return colors.warning;
  return colors.error;
}

function buildLine(data: number[], w: number, h: number, pad = 2) {
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const step = data.length > 1 ? w / (data.length - 1) : 0;
  return data.map((v, i) => {
    const x = i * step;
    const y = h - pad - ((v - min) / range) * (h - pad * 2);
    return [x, y] as const;
  });
}

/** Tiny self-measuring sparkline for KPI tiles. */
export function Spark({ data, color = colors.secondary, height = 30 }: { data?: number[]; color?: string; height?: number }) {
  const [w, setW] = useState(0);
  const series = data && data.length ? data : [];
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }}>
      {w > 0 && series.length > 1 ? (
        <Svg width={w} height={height}>
          <Path d={buildLine(series, w, height).map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ")} stroke={color} strokeWidth={1.6} fill="none" />
        </Svg>
      ) : null}
    </View>
  );
}

/** Self-measuring filled area line (registrations / monthly trend). */
export function TrendArea({ data, color = colors.primary, height = 150 }: { data?: number[]; color?: string; height?: number }) {
  const [w, setW] = useState(0);
  const series = data && data.length ? data : [];
  let path = "";
  let area = "";
  if (w > 0 && series.length > 1) {
    const pts = buildLine(series, w, height, 8);
    path = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
    area = `${path} L${pts[pts.length - 1][0].toFixed(1)} ${height} L0 ${height} Z`;
  }
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }}>
      {path ? (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.22} />
              <Stop offset="1" stopColor={color} stopOpacity={0.02} />
            </LinearGradient>
          </Defs>
          <Line x1={0} y1={height - 1} x2={w} y2={height - 1} stroke={colors.border} strokeWidth={1} />
          <Path d={area} fill="url(#trendFill)" />
          <Path d={path} stroke={color} strokeWidth={2} fill="none" />
        </Svg>
      ) : null}
    </View>
  );
}
