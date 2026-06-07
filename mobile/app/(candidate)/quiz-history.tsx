import React from "react";
import { FlatList, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { candidateApi } from "@/api/endpoints";
import { EmptyState, ErrorView, Loader, Muted, Pill, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { colors, fonts, radius, spacing } from "@/theme";
import { formatDateTime } from "@/lib/format";
import type { ApiError } from "@/api/client";

export default function QuizHistoryScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const q = useQuery({ queryKey: ["candidate", "quizHistory"], queryFn: () => candidateApi.quizHistory(1, 20) });

  return (
    <Screen>
      <ScreenHeader title={t("quiz.history")} onBack={() => router.back()} />
      {q.isLoading ? (
        <Loader />
      ) : q.isError ? (
        <ErrorView message={(q.error as unknown as ApiError)?.message} onRetry={q.refetch} />
      ) : (
        <FlatList
          data={q.data!.sessions.data}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ padding: spacing(4), flexGrow: 1 }}
          ListEmptyComponent={<EmptyState />}
          renderItem={({ item }) => {
            const pct = item.total_questions ? Math.round((item.score / item.total_questions) * 100) : 0;
            const color = pct >= 70 ? colors.passed : pct >= 40 ? colors.warning : colors.failed;
            return (
              <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing(4), marginBottom: spacing(3) }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ fontFamily: fonts.bold, color: colors.text, flex: 1 }} numberOfLines={1}>{item.chapter_label}</Text>
                  <Pill label={`${item.score}/${item.total_questions}`} color={color} />
                </View>
                <Muted style={{ marginTop: spacing(2) }}>{formatDateTime(item.completed_at, i18n.language)}</Muted>
              </View>
            );
          }}
        />
      )}
    </Screen>
  );
}
