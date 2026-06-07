import React from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, spacing } from "@/theme";
import { LocaleSwitcher } from "./LocaleSwitcher";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: colors.bg }}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, padding: spacing(6), paddingTop: insets.top + spacing(6) }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ flexDirection: "row", justifyContent: "flex-end", marginBottom: spacing(4) }}>
          <LocaleSwitcher />
        </View>
        <View style={{ alignItems: "center", marginBottom: spacing(8) }}>
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              backgroundColor: colors.primary,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: spacing(4),
            }}
          >
            <Text style={{ color: colors.textInverse, fontFamily: fonts.bold, fontSize: 30 }}>م</Text>
          </View>
          <Text style={{ fontFamily: fonts.bold, fontSize: 26, color: colors.text }}>{title}</Text>
          {subtitle ? (
            <Text style={{ fontFamily: fonts.regular, fontSize: 15, color: colors.textMuted, marginTop: spacing(1) }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
