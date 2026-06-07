import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Link, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { AuthShell } from "@/components/AuthShell";
import { Button, Field } from "@/components/ui";
import { useAuth } from "@/auth/AuthContext";
import { colors, fonts, spacing } from "@/theme";
import type { ApiError } from "@/api/client";

export default function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit() {
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/(candidate)/(tabs)/dashboard");
    } catch (e) {
      setError((e as unknown as ApiError).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title={t("common.appName")} subtitle={t("auth.candidateLogin")}>
      <Field
        label={t("auth.emailOrPhone")}
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <Field label={t("auth.password")} secureTextEntry value={password} onChangeText={setPassword} />
      {error ? <Text style={{ color: colors.error, fontFamily: fonts.regular, marginBottom: spacing(3) }}>{error}</Text> : null}
      <Button title={t("auth.signIn")} onPress={onSubmit} loading={loading} />

      <Link href="/(auth)/forgot-password" asChild>
        <Pressable style={{ alignItems: "center", marginTop: spacing(4) }}>
          <Text style={{ color: colors.primary, fontFamily: fonts.medium }}>{t("auth.forgotPassword")}</Text>
        </Pressable>
      </Link>

      <View style={{ flexDirection: "row", justifyContent: "center", marginTop: spacing(6), gap: spacing(1.5) }}>
        <Text style={{ color: colors.textMuted, fontFamily: fonts.regular }}>{t("auth.noAccount")}</Text>
        <Link href="/(auth)/register" asChild>
          <Pressable>
            <Text style={{ color: colors.primary, fontFamily: fonts.bold }}>{t("auth.register")}</Text>
          </Pressable>
        </Link>
      </View>

      <Link href="/(auth)/admin-login" asChild>
        <Pressable style={{ alignItems: "center", marginTop: spacing(6) }}>
          <Text style={{ color: colors.secondary, fontFamily: fonts.medium }}>{t("auth.loginAsAdmin")} →</Text>
        </Pressable>
      </Link>
    </AuthShell>
  );
}
