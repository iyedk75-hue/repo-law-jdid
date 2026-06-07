import React, { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { adminApi } from "@/api/endpoints";
import { Avatar, Button, Card, ErrorView, Field, Loader, Muted, Pill, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { colors, fonts, spacing, statusColor } from "@/theme";
import { formatDate } from "@/lib/format";
import { useToast } from "@/components/Toast";
import type { ApiError } from "@/api/client";

export default function AdminCandidateDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();

  const q = useQuery({
    queryKey: ["admin", "candidate", id],
    queryFn: () => adminApi.candidate(String(id)),
    enabled: !!id,
  });

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (q.data?.candidate) {
      setName(q.data.candidate.name ?? "");
      setEmail(q.data.candidate.email ?? "");
      setPhone(q.data.candidate.phone ?? "");
    }
  }, [q.data]);

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      const form = new FormData();
      form.append("name", name);
      form.append("email", email);
      form.append("phone", phone);
      await adminApi.updateCandidate(String(id), form);
      setEditing(false);
      qc.invalidateQueries({ queryKey: ["admin", "candidate", id] });
      qc.invalidateQueries({ queryKey: ["admin", "candidates"] });
      toast.success(t("adminCandidates.updated"));
    } catch (e) {
      const m = (e as unknown as ApiError).message;
      setMsg(m);
      toast.error(m);
    } finally {
      setSaving(false);
    }
  }

  if (q.isLoading) return <Screen><ScreenHeader title={t("adminCandidates.title")} onBack={() => router.back()} /><Loader /></Screen>;
  if (q.isError) return <Screen><ScreenHeader title={t("adminCandidates.title")} onBack={() => router.back()} /><ErrorView message={(q.error as unknown as ApiError)?.message} onRetry={q.refetch} /></Screen>;

  const c = q.data!.candidate;
  return (
    <Screen>
      <ScreenHeader title={c.name} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: spacing(4) }}>
        <Card>
          <View style={{ alignItems: "center", marginBottom: spacing(3) }}>
            <Avatar uri={c.profile_avatar_url} name={c.name} size={72} />
            <Pill label={t(c.status === "active" ? "adminCandidates.active" : "adminCandidates.inactive")} color={statusColor(c.status)} />
          </View>

          {editing ? (
            <>
              <Field label={t("adminCandidates.name")} value={name} onChangeText={setName} />
              <Field label={t("adminCandidates.email")} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
              <Field label={t("adminCandidates.phone")} keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
              {msg ? <Text style={{ color: colors.error, marginBottom: spacing(2), fontFamily: fonts.regular }}>{msg}</Text> : null}
              <Button title={t("common.save")} onPress={save} loading={saving} />
              <Button title={t("common.cancel")} variant="ghost" onPress={() => setEditing(false)} style={{ marginTop: spacing(2) }} />
            </>
          ) : (
            <>
              <Row label={t("adminCandidates.email")} value={c.email ?? "—"} />
              <Row label={t("adminCandidates.phone")} value={c.phone ?? "—"} />
              <Row label={t("adminCandidates.school")} value={c.auto_school_name ?? "—"} />
              <Row label={t("adminCandidates.registeredAt")} value={formatDate(c.registered_at, i18n.language)} />
              <Row label={t("adminCandidates.avgScore")} value={`${q.data!.averageQuizScore}%`} />
              {msg ? <Text style={{ color: colors.success, marginTop: spacing(2), fontFamily: fonts.regular }}>{msg}</Text> : null}
              <Button title={t("adminCandidates.edit")} variant="secondary" onPress={() => setEditing(true)} style={{ marginTop: spacing(3) }} />
            </>
          )}
        </Card>

        <Text style={hStyle}>{t("adminCandidates.examSchedules")}</Text>
        {q.data!.examSchedules.length === 0 ? (
          <Card><Muted>{t("common.empty")}</Muted></Card>
        ) : (
          q.data!.examSchedules.map((e: any) => (
            <Card key={e.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: spacing(3) }}>
              <Text style={{ fontFamily: fonts.medium, color: colors.text }}>{formatDate(e.exam_date, i18n.language)}</Text>
              <Pill label={e.status} color={statusColor(e.status)} />
            </Card>
          ))
        )}

        <Text style={hStyle}>{t("adminCandidates.quizSessions")}</Text>
        {q.data!.quizSessions.filter((s: any) => s.status === "completed").slice(0, 10).map((s: any) => (
          <Card key={s.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: spacing(3) }}>
            <Text style={{ fontFamily: fonts.medium, color: colors.text }} numberOfLines={1}>{s.question_category ?? "—"}</Text>
            <Muted>{Math.round(s.score)}%</Muted>
          </Card>
        ))}
        <View style={{ height: spacing(8) }} />
      </ScrollView>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: spacing(2), borderBottomWidth: 1, borderBottomColor: colors.surfaceAlt }}>
      <Muted>{label}</Muted>
      <Text style={{ fontFamily: fonts.medium, color: colors.text, flexShrink: 1, textAlign: "right" }} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const hStyle = { fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginTop: spacing(5), marginBottom: spacing(2) } as const;
