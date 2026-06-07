import React from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { candidateApi } from "@/api/endpoints";
import { EmptyState, ErrorView, Loader, Muted, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { colors, fonts, radius, spacing } from "@/theme";
import { useToast } from "@/components/Toast";
import { formatDateTime } from "@/lib/format";
import type { ApiError } from "@/api/client";

export default function NotificationsScreen() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["candidate", "notifications"], queryFn: () => candidateApi.notifications(1) });

  const markAll = useMutation({
    mutationFn: candidateApi.markAllRead,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["candidate", "notifications"] }); toast.success(t("notifications.allRead")); },
    onError: (e) => toast.error((e as unknown as ApiError).message),
  });
  const markOne = useMutation({
    mutationFn: (id: string) => candidateApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["candidate", "notifications"] }),
    onError: (e) => toast.error((e as unknown as ApiError).message),
  });

  return (
    <Screen>
      <ScreenHeader
        title={t("notifications.title")}
        subtitle={q.data ? `${q.data.unreadCount}` : undefined}
        right={
          q.data && q.data.unreadCount > 0 ? (
            <Pressable onPress={() => markAll.mutate()} hitSlop={10}>
              <Ionicons name="checkmark-done-outline" size={24} color={colors.textInverse} />
            </Pressable>
          ) : undefined
        }
      />
      {q.isLoading ? (
        <Loader />
      ) : q.isError ? (
        <ErrorView message={(q.error as unknown as ApiError)?.message} onRetry={q.refetch} />
      ) : (
        <FlatList
          data={q.data!.notifications.data}
          keyExtractor={(n) => n.id}
          contentContainerStyle={{ padding: spacing(4), flexGrow: 1 }}
          ListEmptyComponent={<EmptyState text={t("notifications.empty")} />}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => !item.is_read && markOne.mutate(item.id)}
              style={{
                backgroundColor: item.is_read ? colors.surface : "#eff4ff",
                borderRadius: radius.lg, borderWidth: 1, borderColor: item.is_read ? colors.border : colors.primary + "33",
                padding: spacing(4), marginBottom: spacing(3), flexDirection: "row", gap: spacing(3),
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary + "15", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name={item.type === "exam_reminder" ? "calendar-outline" : "notifications-outline"} size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bold, color: colors.text }}>{item.title}</Text>
                <Muted style={{ marginTop: 2 }}>{item.message}</Muted>
                <Text style={{ fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted, marginTop: spacing(2) }}>
                  {formatDateTime(item.created_at, i18n.language)}
                </Text>
              </View>
              {!item.is_read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary }} /> : null}
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}
