import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ResizeMode, Video } from "expo-av";
import * as WebBrowser from "expo-web-browser";
import { Ionicons } from "@expo/vector-icons";
import { candidateApi } from "@/api/endpoints";
import { ErrorView, Loader, Muted, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { AudioPlayer } from "@/components/AudioPlayer";
import { colors, fonts, radius, spacing } from "@/theme";
import { localized } from "@/lib/format";
import { mediaUrl } from "@/config";
import type { ResourceItem } from "@/api/types";
import type { ApiError } from "@/api/client";

export default function CourseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [selected, setSelected] = useState<ResourceItem | null>(null);

  const q = useQuery({
    queryKey: ["candidate", "course", id],
    queryFn: () => candidateApi.course(String(id)),
    enabled: !!id,
  });

  const course = q.data?.course;
  const title = course ? localized(course, "title", i18n.language) || course.title || "—" : "";
  const desc = course ? localized(course, "description", i18n.language) : "";
  const active = selected ?? q.data?.resourceItems[0] ?? null;

  return (
    <Screen>
      <ScreenHeader title={title || t("courses.title")} onBack={() => router.back()} />
      {q.isLoading ? (
        <Loader />
      ) : q.isError ? (
        <ErrorView message={(q.error as unknown as ApiError)?.message} onRetry={q.refetch} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing(4) }}>
          {desc ? <Muted style={{ marginBottom: spacing(4) }}>{desc}</Muted> : null}
          {q.data!.showArabicUnavailable && i18n.language === "ar" ? (
            <View style={{ backgroundColor: "#fff7ed", borderRadius: radius.md, padding: spacing(3), marginBottom: spacing(4) }}>
              <Text style={{ color: colors.secondary, fontFamily: fonts.regular, fontSize: 13 }}>{t("courses.arabicUnavailable")}</Text>
            </View>
          ) : null}

          {/* Active viewer */}
          {active ? <ResourceViewer item={active} /> : <Muted>{t("common.empty")}</Muted>}

          {/* Resource list */}
          <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginTop: spacing(5), marginBottom: spacing(2) }}>
            {t("courses.resources")}
          </Text>
          {q.data!.resourceItems.map((r) => {
            const isActive = active?.key === r.key;
            return (
              <Pressable
                key={r.key}
                onPress={() => setSelected(r)}
                style={{
                  flexDirection: "row", alignItems: "center", gap: spacing(3),
                  backgroundColor: isActive ? colors.primary + "10" : colors.surface,
                  borderWidth: 1, borderColor: isActive ? colors.primary : colors.border,
                  borderRadius: radius.md, padding: spacing(3), marginBottom: spacing(2),
                }}
              >
                <Ionicons name={iconFor(r.viewer_kind)} size={22} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.medium, color: colors.text }} numberOfLines={1}>{r.display_title}</Text>
                  {r.type_label ? <Muted>{r.type_label}</Muted> : null}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </Screen>
  );
}

function ResourceViewer({ item }: { item: ResourceItem }) {
  const { t } = useTranslation();
  const url = mediaUrl(item.viewer_url);

  if (item.viewer_kind === "audio") {
    return <AudioPlayer url={item.viewer_url} title={item.display_title} />;
  }
  if (item.viewer_kind === "video" && url) {
    return (
      <Video
        source={{ uri: url }}
        style={{ width: "100%", aspectRatio: 16 / 9, borderRadius: radius.lg, backgroundColor: "#000" }}
        useNativeControls
        resizeMode={ResizeMode.CONTAIN}
      />
    );
  }
  // pdf / note → open in the system browser (works in Expo Go, all platforms).
  return (
    <Pressable
      onPress={() => url && WebBrowser.openBrowserAsync(url)}
      style={{
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing(2),
        backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: spacing(4),
      }}
    >
      <Ionicons name="document-text-outline" size={22} color={colors.textInverse} />
      <Text style={{ color: colors.textInverse, fontFamily: fonts.bold }}>{t("courses.openExternal")}</Text>
    </Pressable>
  );
}

function iconFor(kind: ResourceItem["viewer_kind"]): any {
  switch (kind) {
    case "audio": return "musical-notes-outline";
    case "video": return "videocam-outline";
    case "pdf": return "document-text-outline";
    default: return "reader-outline";
  }
}
