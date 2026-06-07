import React from "react";
import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/auth/AuthContext";
import { Loader } from "@/components/ui";

export default function AuthLayout() {
  const { authReady, isAuthenticated, isSchoolAdmin } = useAuth();

  if (!authReady) return <Loader />;
  if (isAuthenticated) {
    return <Redirect href={isSchoolAdmin ? "/(admin)/(tabs)/dashboard" : "/(candidate)/(tabs)/dashboard"} />;
  }
  return <Stack screenOptions={{ headerShown: false }} />;
}
