import React, { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { adminApi } from "@/api/endpoints";
import { Button, Card, ErrorView, Field, Loader, Muted, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { colors, fonts, radius, spacing } from "@/theme";
import { useToast } from "@/components/Toast";
import type { ApiError } from "@/api/client";

export default function AdminCandidateCreateScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();

  const form = useQuery({ queryKey: ["admin", "candidateCreateForm"], queryFn: adminApi.createForm });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [gender, setGender] = useState<"" | "male" | "female">("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setSaving(true);
    try {
      const schoolId = form.data?.schools?.[0]?.id;
      const fd = new FormData();
      fd.append("name", name);
      fd.append("email", email);
      fd.append("phone", phone);
      fd.append("password", password);
      fd.append("password_confirmation", confirm);
      if (schoolId) fd.append("auto_school_id", schoolId);
      if (gender) fd.append("gender", gender);
      await adminApi.createCandidate(fd);
      qc.invalidateQueries({ queryKey: ["admin", "candidates"] });
      toast.success(t("adminCandidates.created"));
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
      <ScreenHeader title={t("adminCandidates.create")} onBack={() => router.back()} />
      {form.isLoading ? (
        <Loader />
      ) : form.isError ? (
        <ErrorView message={(form.error as unknown as ApiError)?.message} onRetry={form.refetch} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing(4) }}>
          <Card>
            {form.data?.schools?.[0]?.name ? (
              <Muted style={{ marginBottom: spacing(3) }}>{t("adminCandidates.school")}: {form.data.schools[0].name}</Muted>
            ) : null}
            <Field label={t("adminCandidates.name")} value={name} onChangeText={setName} />
            <Field label={t("adminCandidates.email")} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
            <Field label={t("adminCandidates.phone")} keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
            <Field label={t("adminCandidates.password")} secureTextEntry value={password} onChangeText={setPassword} />
            <Field label={t("adminCandidates.confirmPassword")} secureTextEntry value={confirm} onChangeText={setConfirm} />

            <Text style={{ fontFamily: fonts.medium, color: colors.text, marginBottom: spacing(2) }}>{t("adminCandidates.gender")}</Text>
            <View style={{ flexDirection: "row", gap: spacing(2), marginBottom: spacing(4) }}>
              {(["male", "female"] as const).map((g) => {
                const active = gender === g;
                return (
                  <Text
                    key={g}
                    onPress={() => setGender(active ? "" : g)}
                    style={{
                      paddingHorizontal: spacing(4), paddingVertical: spacing(2.5), borderRadius: radius.pill,
                      overflow: "hidden", fontFamily: fonts.medium,
                      color: active ? colors.textInverse : colors.textMuted,
                      backgroundColor: active ? colors.primary : "transparent",
                      borderWidth: 1, borderColor: active ? colors.primary : colors.border,
                    }}
                  >
                    {t(`profile.${g}`)}
                  </Text>
                );
              })}
            </View>

            {error ? <Text style={{ color: colors.error, marginBottom: spacing(3), fontFamily: fonts.regular }}>{error}</Text> : null}
            <Button title={t("common.save")} onPress={submit} loading={saving} />
          </Card>
        </ScrollView>
      )}
    </Screen>
  );
}
