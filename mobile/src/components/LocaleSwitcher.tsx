import React, { useState } from "react";
import { Pressable, Text, View, Alert } from "react-native";
import { useTranslation } from "react-i18next";
import { setLocale, type Locale } from "@/i18n";
import { colors, fonts, radius, spacing } from "@/theme";

/**
 * Two-button AR / FR switcher. Flipping RTL <-> LTR requires an app reload to
 * fully apply (React Native limitation); we surface that with an alert.
 */
export function LocaleSwitcher() {
  const { i18n } = useTranslation();
  const [current, setCurrent] = useState<Locale>((i18n.language as Locale) ?? "ar");

  async function choose(l: Locale) {
    if (l === current) return;
    const needsReload = await setLocale(l);
    setCurrent(l);
    if (needsReload) {
      Alert.alert("Massar", "Redémarrez l'application pour appliquer la direction du texte.\nأعد تشغيل التطبيق لتطبيق اتجاه النص.");
    }
  }

  return (
    <View style={{ flexDirection: "row", gap: spacing(2) }}>
      {(["ar", "fr"] as Locale[]).map((l) => {
        const active = l === current;
        return (
          <Pressable
            key={l}
            onPress={() => choose(l)}
            style={{
              paddingHorizontal: spacing(3),
              paddingVertical: spacing(1.5),
              borderRadius: radius.pill,
              backgroundColor: active ? colors.primary : "transparent",
              borderWidth: 1,
              borderColor: active ? colors.primary : colors.border,
            }}
          >
            <Text style={{ fontFamily: fonts.medium, color: active ? colors.textInverse : colors.textMuted }}>
              {l === "ar" ? "العربية" : "Français"}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
