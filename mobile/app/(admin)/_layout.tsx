import React from "react";
import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/auth/AuthContext";
import { Loader } from "@/components/ui";
import { ChatWidget } from "@/components/chatbot/ChatWidget";

export default function AdminLayout() {
  const { authReady, isAuthenticated, isSchoolAdmin, isCandidate } = useAuth();

  if (!authReady) return <Loader />;
  if (!isAuthenticated) return <Redirect href="/(auth)/admin-login" />;
  if (!isSchoolAdmin) {
    return <Redirect href={isCandidate ? "/(candidate)/(tabs)/dashboard" : "/(auth)/admin-login"} />;
  }
  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <ChatWidget />
    </>
  );
}
