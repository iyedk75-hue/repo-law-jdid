import React from "react";
import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/auth/AuthContext";
import { Loader } from "@/components/ui";
import { EntryReminders } from "@/components/EntryReminders";
import { ChatWidget } from "@/components/chatbot/ChatWidget";

export default function CandidateLayout() {
  const { authReady, isAuthenticated, isCandidate, isSchoolAdmin } = useAuth();

  if (!authReady) return <Loader />;
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (!isCandidate) {
    // An admin somehow landed here → send them to their area.
    return <Redirect href={isSchoolAdmin ? "/(admin)/(tabs)/dashboard" : "/(auth)/login"} />;
  }
  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <EntryReminders />
      <ChatWidget />
    </>
  );
}
