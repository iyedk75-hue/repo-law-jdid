import React, { useState } from "react";
import { Pressable, Text } from "react-native";
import { Link } from "expo-router";
import { useTranslation } from "react-i18next";
import { AuthShell } from "@/components/AuthShell";
import { Button, Field } from "@/components/ui";
import { authApi } from "@/api/endpoints";
import { colors, fonts, spacing } from "@/theme";

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit() {
    setLoading(true);
    try {
      await authApi.forgotPassword(email.trim());
    } catch {
      // The endpoint intentionally does not reveal whether the account exists.
    } finally {
      setSent(true);
      setLoading(false);
    }
  }

  return (
    <AuthShell title={t("auth.forgotPassword")}>
      <Field label={t("auth.email")} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      {sent ? (
        <Text style={{ color: colors.success, fontFamily: fonts.medium, marginBottom: spacing(3) }}>{t("auth.resetSent")}</Text>
      ) : null}
      <Button title={t("auth.signIn")} onPress={onSubmit} loading={loading} />
      <Link href="/(auth)/login" asChild>
        <Pressable style={{ alignItems: "center", marginTop: spacing(6) }}>
          <Text style={{ color: colors.primary, fontFamily: fonts.medium }}>← {t("common.back")}</Text>
        </Pressable>
      </Link>
    </AuthShell>
  );
}
