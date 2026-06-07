import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Link, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { AuthShell } from "@/components/AuthShell";
import { Button, Field } from "@/components/ui";
import { useAuth } from "@/auth/AuthContext";
import { colors, fonts, spacing } from "@/theme";
import type { ApiError } from "@/api/client";

export default function RegisterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit() {
    setError(null);
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password, confirm);
      setDone(true);
      setTimeout(() => router.replace("/(auth)/login"), 1200);
    } catch (e) {
      setError((e as unknown as ApiError).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title={t("auth.register")} subtitle={t("common.appName")}>
      {done ? (
        <Text style={{ color: colors.success, fontFamily: fonts.medium, textAlign: "center", marginBottom: spacing(4) }}>
          {t("auth.registerSuccess")}
        </Text>
      ) : null}
      <Field label={t("auth.name")} value={name} onChangeText={setName} />
      <Field label={t("auth.email")} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <Field label={t("auth.password")} secureTextEntry value={password} onChangeText={setPassword} />
      <Field label={t("auth.confirmPassword")} secureTextEntry value={confirm} onChangeText={setConfirm} />
      {error ? <Text style={{ color: colors.error, fontFamily: fonts.regular, marginBottom: spacing(3) }}>{error}</Text> : null}
      <Button title={t("auth.registerCta")} onPress={onSubmit} loading={loading} />

      <View style={{ flexDirection: "row", justifyContent: "center", marginTop: spacing(6), gap: spacing(1.5) }}>
        <Text style={{ color: colors.textMuted, fontFamily: fonts.regular }}>{t("auth.haveAccount")}</Text>
        <Link href="/(auth)/login" asChild>
          <Pressable>
            <Text style={{ color: colors.primary, fontFamily: fonts.bold }}>{t("auth.signIn")}</Text>
          </Pressable>
        </Link>
      </View>
    </AuthShell>
  );
}
