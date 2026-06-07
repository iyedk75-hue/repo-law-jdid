import React, { useState } from "react";
import { Alert, FlatList, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { adminApi } from "@/api/endpoints";
import { Button, EmptyState, ErrorView, Field, Loader, Muted, Pill, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { colors, fonts, radius, spacing, statusColor } from "@/theme";
import { formatDate } from "@/lib/format";
import { useToast } from "@/components/Toast";
import type { ApiError } from "@/api/client";
import type { ExamRow } from "@/api/types";

const STATUS_KEY: Record<string, string> = {
  scheduled: "adminExams.scheduled",
  passed: "adminExams.passed",
  failed: "adminExams.failed",
  cancelled: "adminExams.cancelled",
};
const STATUSES = ["scheduled", "passed", "failed", "cancelled"] as const;

export default function AdminExamsScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<ExamRow | null>(null);
  const q = useQuery({ queryKey: ["admin", "exams"], queryFn: () => adminApi.exams(1) });

  useFocusEffect(
    React.useCallback(() => {
      q.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "exams"] });

  return (
    <Screen>
      <ScreenHeader
        title={t("adminExams.title")}
        right={
          <Pressable onPress={() => router.push("/(admin)/exams/new")} hitSlop={10}>
            <Ionicons name="add-circle" size={28} color={colors.textInverse} />
          </Pressable>
        }
      />
      {q.isLoading ? (
        <Loader />
      ) : q.isError ? (
        <ErrorView message={(q.error as unknown as ApiError)?.message} onRetry={q.refetch} />
      ) : (
        <FlatList
          data={q.data!.exams.data}
          keyExtractor={(e) => e.id}
          contentContainerStyle={{ padding: spacing(4), flexGrow: 1 }}
          ListEmptyComponent={<EmptyState text={t("adminExams.empty")} />}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => setEditing(item)}
              style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing(4), marginBottom: spacing(3) }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontFamily: fonts.bold, color: colors.text, flex: 1 }} numberOfLines={1}>{item.user_name}</Text>
                <Pill label={t(STATUS_KEY[item.status] ?? "adminExams.scheduled")} color={statusColor(item.status)} />
              </View>
              <Muted style={{ marginTop: spacing(2) }}>{formatDate(item.exam_date, i18n.language)}</Muted>
              {item.note ? <Muted>{item.note}</Muted> : null}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: spacing(3) }}>
                <Ionicons name="create-outline" size={15} color={colors.primary} />
                <Text style={{ color: colors.primary, fontFamily: fonts.medium, fontSize: 13 }}>{t("adminExams.edit")}</Text>
              </View>
            </Pressable>
          )}
        />
      )}

      {editing && (
        <EditExamModal exam={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); refresh(); }} />
      )}
    </Screen>
  );
}

function EditExamModal({ exam, onClose, onDone }: { exam: ExamRow; onClose: () => void; onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [date, setDate] = useState(() => {
    const d = new Date(exam.exam_date);
    return isNaN(d.getTime()) ? new Date() : d;
  });
  const [showPicker, setShowPicker] = useState(false);
  const [status, setStatus] = useState(exam.status);
  const [note, setNote] = useState(exam.note || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true); setError(null);
    try {
      await adminApi.updateExam(exam.id, { exam_date: date.toISOString(), status, note: note || undefined });
      toast.success(t("adminExams.updated"));
      onDone();
    } catch (e) { const m = (e as ApiError).message; setError(m); toast.error(m); } finally { setSaving(false); }
  };

  const remove = () => {
    Alert.alert(t("common.appName"), t("adminExams.deleteConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("adminExams.delete"), style: "destructive",
        onPress: async () => {
          try { await adminApi.deleteExam(exam.id); toast.success(t("adminExams.deleted")); onDone(); }
          catch (e) { const m = (e as ApiError).message; setError(m); toast.error(m); }
        },
      },
    ]);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: spacing(5), maxHeight: "88%" }}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.text, marginBottom: spacing(1) }}>{t("adminExams.edit")}</Text>
            <Muted style={{ marginBottom: spacing(3) }}>{exam.user_name}</Muted>

            <Text style={{ fontFamily: fonts.medium, color: colors.text, marginBottom: spacing(1.5) }}>{t("adminExams.date")}</Text>
            <Pressable
              onPress={() => setShowPicker(true)}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing(3.5), backgroundColor: colors.surface }}
            >
              <Text style={{ fontFamily: fonts.medium, color: colors.text }}>{formatDate(date.toISOString(), i18n.language)}</Text>
              <Ionicons name="calendar-outline" size={20} color={colors.primary} />
            </Pressable>
            {showPicker ? (
              <DateTimePicker
                value={date}
                mode="date"
                onChange={(_, d) => { setShowPicker(Platform.OS === "ios"); if (d) setDate(d); }}
              />
            ) : null}

            <Text style={{ fontFamily: fonts.medium, color: colors.text, marginTop: spacing(3), marginBottom: spacing(1.5) }}>{t("adminExams.status")}</Text>
            <View style={{ flexDirection: "row", gap: spacing(2), flexWrap: "wrap" }}>
              {STATUSES.map((st) => {
                const active = status === st;
                const col = statusColor(st);
                return (
                  <Pressable key={st} onPress={() => setStatus(st)} style={{ paddingHorizontal: spacing(3), paddingVertical: spacing(2), borderRadius: radius.pill, borderWidth: 1.5, borderColor: active ? col : colors.border, backgroundColor: active ? col + "18" : "transparent" }}>
                    <Text style={{ fontFamily: fonts.medium, color: active ? col : colors.textMuted }}>{t(STATUS_KEY[st])}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ marginTop: spacing(3) }}>
              <Field label={t("adminExams.note")} value={note} onChangeText={setNote} multiline />
            </View>

            {error ? <Text style={{ color: colors.error, fontFamily: fonts.regular, marginBottom: spacing(2) }}>{error}</Text> : null}

            <Button title={t("common.save")} onPress={save} loading={saving} />
            <Button title={t("adminExams.delete")} variant="danger" onPress={remove} style={{ marginTop: spacing(2) }} />
            <Button title={t("common.cancel")} variant="ghost" onPress={onClose} style={{ marginTop: spacing(2), marginBottom: spacing(4) }} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
