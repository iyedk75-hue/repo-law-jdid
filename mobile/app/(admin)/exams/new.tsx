import React, { useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { adminApi } from "@/api/endpoints";
import { Button, Card, EmptyState, ErrorView, Field, Loader, Muted, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { colors, fonts, radius, spacing } from "@/theme";
import { formatDate } from "@/lib/format";
import { useToast } from "@/components/Toast";
import type { ApiError } from "@/api/client";

export default function AdminExamCreateScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();

  const form = useQuery({ queryKey: ["admin", "examCreateForm"], queryFn: adminApi.examCreateForm });

  const [userId, setUserId] = useState<string | null>(null);
  const [date, setDate] = useState(new Date(Date.now() + 24 * 3600 * 1000));
  const [showPicker, setShowPicker] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [candQuery, setCandQuery] = useState("");

  async function submit() {
    if (!userId) {
      setError(t("adminExams.candidate"));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await adminApi.createExam({ user_id: userId, exam_date: date.toISOString(), status: "scheduled", note: note || undefined });
      qc.invalidateQueries({ queryKey: ["admin", "exams"] });
      toast.success(t("adminExams.created"));
      router.back();
    } catch (e) {
      const m = (e as unknown as ApiError).message;
      setError(m);
      toast.error(m);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScreenHeader title={t("adminExams.create")} onBack={() => router.back()} />
      {form.isLoading ? (
        <Loader />
      ) : form.isError ? (
        <ErrorView message={(form.error as unknown as ApiError)?.message} onRetry={form.refetch} />
      ) : (form.data?.candidates ?? []).length === 0 ? (
        <EmptyState text={t("adminExams.noCandidates")} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing(4) }}>
          <Text style={{ fontFamily: fonts.medium, color: colors.text, marginBottom: spacing(2) }}>{t("adminExams.candidate")}</Text>
          <Field placeholder={t("adminCandidates.search")} value={candQuery} onChangeText={setCandQuery} />
          <Card style={{ padding: spacing(2) }}>
            {form.data!.candidates
              .filter((c) => c.name.toLowerCase().includes(candQuery.trim().toLowerCase()))
              .map((c) => {
              const active = userId === c.id;
              const disabled = c.has_scheduled;
              return (
                <Pressable
                  key={c.id}
                  disabled={disabled}
                  onPress={() => setUserId(c.id)}
                  style={{
                    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                    padding: spacing(3), borderRadius: radius.md,
                    backgroundColor: active ? colors.primary + "12" : "transparent",
                    opacity: disabled ? 0.45 : 1,
                  }}
                >
                  <Text style={{ fontFamily: fonts.medium, color: colors.text }}>{c.name}</Text>
                  {disabled ? (
                    <Muted>{t("adminExams.alreadyScheduled")}</Muted>
                  ) : active ? (
                    <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                  ) : null}
                </Pressable>
              );
            })}
          </Card>

          <Text style={{ fontFamily: fonts.medium, color: colors.text, marginTop: spacing(4), marginBottom: spacing(2) }}>{t("adminExams.date")}</Text>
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
              minimumDate={new Date()}
              onChange={(_, d) => {
                setShowPicker(Platform.OS === "ios");
                if (d) setDate(d);
              }}
            />
          ) : null}

          <View style={{ marginTop: spacing(4) }}>
            <Field label={t("adminExams.note")} value={note} onChangeText={setNote} multiline />
          </View>

          {error ? <Text style={{ color: colors.error, marginBottom: spacing(3), fontFamily: fonts.regular }}>{error}</Text> : null}
          <Button title={t("common.save")} onPress={submit} loading={saving} />
        </ScrollView>
      )}
    </Screen>
  );
}
