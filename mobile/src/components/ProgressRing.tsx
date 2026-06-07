import React from "react";
import { View, Text } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { colors, fonts } from "@/theme";

/** Circular progress ring mirroring the web candidate dashboard. value is 0–100. */
export function ProgressRing({
  value,
  size = 96,
  stroke = 9,
  color = colors.secondary,
  label,
  caption,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
  caption?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.surfaceAlt} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text style={{ fontFamily: fonts.bold, fontSize: 20, color: colors.text }}>{label ?? `${Math.round(clamped)}%`}</Text>
      {caption ? <Text style={{ fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted }}>{caption}</Text> : null}
    </View>
  );
}
