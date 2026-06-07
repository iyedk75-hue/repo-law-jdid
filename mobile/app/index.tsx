import React from "react";
import { Redirect } from "expo-router";
import { useAuth } from "@/auth/AuthContext";
import { Loader } from "@/components/ui";

/** Entry router: send the user to the right area based on auth + role. */
export default function Index() {
  const { authReady, isAuthenticated, isSchoolAdmin } = useAuth();

  if (!authReady) return <Loader />;
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (isSchoolAdmin) return <Redirect href="/(admin)/(tabs)/dashboard" />;
  return <Redirect href="/(candidate)/(tabs)/dashboard" />;
}
