import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { Avatar, Button, Card, Field, Muted, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { useAuth } from "@/auth/AuthContext";
import { useToast } from "@/components/Toast";
import { profileApi } from "@/api/endpoints";
import { colors, fonts, spacing } from "@/theme";
import type { ApiError } from "@/api/client";

export function ProfileView() {
  const { t } = useTranslation();
  const { user, setUser, logout } = useAuth();
  const toast = useToast();

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function pickPhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (!res.canceled) setPhoto(res.assets[0]);
  }

  async function saveProfile() {
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const form = new FormData();
      form.append("name", name);
      form.append("email", email);
      form.append("phone", phone);
      if (photo) {
        const filename = photo.fileName ?? `avatar.${(photo.uri.split(".").pop() ?? "jpg")}`;
        form.append("profile_photo", {
          uri: photo.uri,
          name: filename,
          type: photo.mimeType ?? "image/jpeg",
        } as any);
      }
      const { user: updated } = await profileApi.update(form);
      setUser({ ...(user as any), ...updated });
      setPhoto(null);
      setProfileMsg({ ok: true, text: t("profile.saved") });
      toast.success(t("profile.saved"));
    } catch (e) {
      const m = (e as unknown as ApiError).message;
      setProfileMsg({ ok: false, text: m });
      toast.error(m);
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword() {
    setSavingPwd(true);
    setPwdMsg(null);
    try {
      await profileApi.updatePassword(currentPassword, newPassword, confirm);
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
      setPwdMsg({ ok: true, text: t("profile.passwordUpdated") });
      toast.success(t("profile.passwordUpdated"));
    } catch (e) {
      const m = (e as unknown as ApiError).message;
      setPwdMsg({ ok: false, text: m });
      toast.error(m);
    } finally {
      setSavingPwd(false);
    }
  }

  return (
    <Screen>
      <ScreenHeader title={t("profile.title")} />
      <ScrollView contentContainerStyle={{ padding: spacing(4) }}>
        <Card>
          <View style={{ alignItems: "center", marginBottom: spacing(4) }}>
            <Pressable onPress={pickPhoto}>
              <Avatar uri={photo?.uri ?? user?.profile_avatar_url} name={user?.name} size={88} />
              <View style={{ position: "absolute", bottom: 0, right: 0, backgroundColor: colors.primary, borderRadius: 14, padding: 6 }}>
                <Ionicons name="camera" size={14} color={colors.textInverse} />
              </View>
            </Pressable>
            <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.text, marginTop: spacing(3) }}>{user?.name}</Text>
            <Muted>{user?.email ?? user?.phone}</Muted>
          </View>

          <Field label={t("profile.name")} value={name} onChangeText={setName} />
          <Field label={t("profile.email")} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
          <Field label={t("profile.phone")} keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
          {profileMsg ? <Text style={{ color: profileMsg.ok ? colors.success : colors.error, marginBottom: spacing(2), fontFamily: fonts.regular }}>{profileMsg.text}</Text> : null}
          <Button title={t("common.save")} onPress={saveProfile} loading={savingProfile} />
        </Card>

        <Card>
          <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginBottom: spacing(3) }}>{t("profile.changePassword")}</Text>
          <Field label={t("profile.currentPassword")} secureTextEntry value={currentPassword} onChangeText={setCurrentPassword} />
          <Field label={t("profile.newPassword")} secureTextEntry value={newPassword} onChangeText={setNewPassword} />
          <Field label={t("profile.confirmNewPassword")} secureTextEntry value={confirm} onChangeText={setConfirm} />
          {pwdMsg ? <Text style={{ color: pwdMsg.ok ? colors.success : colors.error, marginBottom: spacing(2), fontFamily: fonts.regular }}>{pwdMsg.text}</Text> : null}
          <Button title={t("profile.updatePassword")} variant="secondary" onPress={savePassword} loading={savingPwd} />
        </Card>

        <Card>
          <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginBottom: spacing(3) }}>{t("profile.language")}</Text>
          <LocaleSwitcher />
        </Card>

        <Button title={t("common.logout")} variant="danger" onPress={logout} style={{ marginTop: spacing(2), marginBottom: spacing(8) }} />
      </ScrollView>
    </Screen>
  );
}
