import React, { useState } from "react";
import { Pressable, Text } from "react-native";
import { Link, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { AuthShell } from "@/components/AuthShell";
import { Button, Field } from "@/components/ui";
import { useAuth } from "@/auth/AuthContext";
import { colors, fonts, spacing } from "@/theme";
import type { ApiError } from "@/api/client";

export default function AdminLoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { adminLogin } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit() {
    setError(null);
    setLoading(true);
    try {
      await adminLogin(email.trim(), password);
      router.replace("/(admin)/(tabs)/dashboard");
    } catch (e) {
      setError((e as unknown as ApiError).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title={t("common.appName")} subtitle={t("auth.adminLogin")}>
      <Field
        label={t("auth.emailOrPhone")}
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Field label={t("auth.password")} secureTextEntry value={password} onChangeText={setPassword} />
      {error ? <Text style={{ color: colors.error, fontFamily: fonts.regular, marginBottom: spacing(3) }}>{error}</Text> : null}
      <Button title={t("auth.signIn")} variant="secondary" onPress={onSubmit} loading={loading} />

      <Link href="/(auth)/login" asChild>
        <Pressable style={{ alignItems: "center", marginTop: spacing(6) }}>
          <Text style={{ color: colors.primary, fontFamily: fonts.medium }}>← {t("auth.loginAsCandidate")}</Text>
        </Pressable>
      </Link>
    </AuthShell>
  );
}
