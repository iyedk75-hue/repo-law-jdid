import React from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors, fonts, spacing } from "@/theme";

export function ScreenHeader({
  title,
  subtitle,
  right,
  onBack,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: colors.primary,
        paddingTop: insets.top + spacing(3),
        paddingBottom: spacing(4),
        paddingHorizontal: spacing(5),
        borderBottomLeftRadius: 22,
        borderBottomRightRadius: 22,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing(2), flex: 1 }}>
          {onBack ? (
            <Pressable onPress={onBack} hitSlop={10}>
              <Ionicons name="chevron-back" size={26} color={colors.textInverse} />
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 22, color: colors.textInverse }} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: "#cdd6e6", marginTop: 2 }} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
        {right}
      </View>
    </View>
  );
}
