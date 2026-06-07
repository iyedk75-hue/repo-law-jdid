import React, { useState } from "react";
import { FlatList, Modal, Pressable, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { adminApi } from "@/api/endpoints";
import { Avatar, EmptyState, ErrorView, Field, Loader, Muted, Pill, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { colors, fonts, radius, spacing, statusColor } from "@/theme";
import type { ApiError } from "@/api/client";
import type { CandidateRow } from "@/api/types";

export default function AdminCandidatesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [preview, setPreview] = useState<CandidateRow | null>(null);

  // Debounce search input.
  React.useEffect(() => {
    const id = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(id);
  }, [search]);

  const q = useQuery({
    queryKey: ["admin", "candidates", debounced],
    queryFn: () => adminApi.candidates({ q: debounced, page: 1, per_page: 30 }),
  });

  useFocusEffect(
    React.useCallback(() => {
      q.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  return (
    <Screen>
      <ScreenHeader
        title={t("adminCandidates.title")}
        right={
          <Pressable onPress={() => router.push("/(admin)/candidates/new")} hitSlop={10}>
            <Ionicons name="add-circle" size={28} color={colors.textInverse} />
          </Pressable>
        }
      />
      <View style={{ padding: spacing(4), paddingBottom: 0 }}>
        <Field placeholder={t("adminCandidates.search")} value={search} onChangeText={setSearch} />
      </View>
      {q.isLoading ? (
        <Loader />
      ) : q.isError ? (
        <ErrorView message={(q.error as unknown as ApiError)?.message} onRetry={q.refetch} />
      ) : (
        <FlatList
          data={q.data!.candidates.data}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ padding: spacing(4), paddingTop: 0, flexGrow: 1 }}
          ListEmptyComponent={<EmptyState text={t("adminCandidates.empty")} />}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/(admin)/candidates/${item.id}`)}
              style={{
                flexDirection: "row", alignItems: "center", gap: spacing(3),
                backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
                padding: spacing(3.5), marginBottom: spacing(3),
              }}
            >
              {/* Tapping the avatar previews the photo; tapping the row opens the profile. */}
              <Pressable onPress={() => setPreview(item)} hitSlop={6}>
                <Avatar uri={item.profile_avatar_url} name={item.name} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bold, color: colors.text }} numberOfLines={1}>{item.name}</Text>
                <Muted>{item.email ?? item.phone ?? "—"}</Muted>
              </View>
              <Pill label={t(item.status === "active" ? "adminCandidates.active" : "adminCandidates.inactive")} color={statusColor(item.status)} />
            </Pressable>
          )}
        />
      )}

      {/* Avatar preview */}
      <Modal visible={!!preview} transparent animationType="fade" onRequestClose={() => setPreview(null)}>
        <Pressable onPress={() => setPreview(null)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.8)", alignItems: "center", justifyContent: "center", padding: spacing(8) }}>
          {preview ? (
            <>
              <Avatar uri={preview.profile_avatar_url} name={preview.name} size={220} />
              <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: "#fff", marginTop: spacing(5), textAlign: "center" }}>{preview.name}</Text>
            </>
          ) : null}
        </Pressable>
      </Modal>
    </Screen>
  );
}
