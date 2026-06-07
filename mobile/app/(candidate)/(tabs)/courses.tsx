import React from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { candidateApi } from "@/api/endpoints";
import { Avatar, EmptyState, ErrorView, Loader, Muted, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { colors, fonts, radius, spacing } from "@/theme";
import { localized } from "@/lib/format";
import { Ionicons } from "@expo/vector-icons";
import type { ApiError } from "@/api/client";

export default function CoursesScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const q = useQuery({ queryKey: ["candidate", "courses"], queryFn: candidateApi.courses });

  return (
    <Screen>
      <ScreenHeader title={t("courses.title")} />
      {q.isLoading ? (
        <Loader />
      ) : q.isError ? (
        <ErrorView message={(q.error as unknown as ApiError)?.message} onRetry={q.refetch} />
      ) : (
        <FlatList
          data={q.data!.courses.data}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ padding: spacing(4), flexGrow: 1 }}
          ListEmptyComponent={<EmptyState text={t("courses.empty")} />}
          renderItem={({ item }) => {
            const title = localized(item, "title", i18n.language) || item.title || "—";
            const desc = localized(item, "description", i18n.language);
            const catLabel = item.category ? q.data!.categoryLabels[item.category] ?? item.category : null;
            return (
              <Pressable
                onPress={() => router.push(`/(candidate)/courses/${item.id}`)}
                style={({ pressed }) => [
                  {
                    backgroundColor: colors.surface,
                    borderRadius: radius.lg,
                    borderWidth: 1,
                    borderColor: colors.border,
                    padding: spacing(4),
                    marginBottom: spacing(3),
                    opacity: pressed ? 0.85 : 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing(3),
                  },
                ]}
              >
                <View
                  style={{
                    width: 48, height: 48, borderRadius: radius.md,
                    backgroundColor: colors.primary + "12",
                    alignItems: "center", justifyContent: "center",
                  }}
                >
                  <Ionicons name="play-circle-outline" size={28} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.text }} numberOfLines={1}>{title}</Text>
                  {desc ? <Muted style={{ marginTop: 2 }}>{desc}</Muted> : null}
                  <View style={{ flexDirection: "row", gap: spacing(2), marginTop: spacing(2) }}>
                    {catLabel ? <Tag text={catLabel} /> : null}
                    {item.has_audio ? <Tag text={t("courses.audio")} icon="musical-notes-outline" /> : null}
                    {item.duration_minutes ? <Tag text={t("courses.duration", { count: item.duration_minutes })} /> : null}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
              </Pressable>
            );
          }}
        />
      )}
    </Screen>
  );
}

function Tag({ text, icon }: { text: string; icon?: any }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: spacing(2.5), paddingVertical: 3 }}>
      {icon ? <Ionicons name={icon} size={12} color={colors.textMuted} /> : null}
      <Text style={{ fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted }}>{text}</Text>
    </View>
  );
}
