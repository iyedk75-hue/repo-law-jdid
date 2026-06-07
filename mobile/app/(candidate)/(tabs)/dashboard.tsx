import React from "react";
import { ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { candidateApi } from "@/api/endpoints";
import { useAuth } from "@/auth/AuthContext";
import { Button, Card, EmptyState, ErrorView, Loader, Muted, Pill, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ProgressRing } from "@/components/ProgressRing";
import { colors, fonts, spacing, statusColor } from "@/theme";
import { formatDate } from "@/lib/format";
import type { ApiError } from "@/api/client";

const fmtMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export default function DashboardScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const q = useQuery({ queryKey: ["candidate", "dashboard"], queryFn: candidateApi.dashboard });

  return (
    <Screen>
      <ScreenHeader title={t("dashboard.welcome", { name: user?.name ?? "" })} subtitle={t("common.appName")} />
      {q.isLoading ? (
        <Loader />
      ) : q.isError ? (
        <ErrorView message={(q.error as unknown as ApiError)?.message} onRetry={q.refetch} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing(4) }}>
          {!q.data!.canAccessLearning ? (
            <Card style={{ borderColor: colors.error, backgroundColor: "#fff5f5" }}>
              <Text style={{ color: colors.error, fontFamily: fonts.medium }}>{t("dashboard.accountInactive")}</Text>
            </Card>
          ) : null}

          {/* Stat rings */}
          <Card>
            <View style={{ flexDirection: "row", justifyContent: "space-around", alignItems: "center" }}>
              <ProgressRing
                value={q.data!.averageScore}
                caption={t("dashboard.avgScore")}
                color={colors.secondary}
              />
              <View style={{ gap: spacing(3) }}>
                <Stat label={t("dashboard.quizzesTaken")} value={q.data!.quizSessions} />
                <Stat label={t("dashboard.completed")} value={q.data!.completedQuizzes} />
                <Stat label={t("dashboard.coursesAvailable")} value={q.data!.coursesAvailable} />
              </View>
            </View>
          </Card>

          {/* Next exam */}
          <Card>
            <Text style={styles_h}>{t("dashboard.nextExam")}</Text>
            {q.data!.nextExam ? (
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.text }}>
                  {formatDate(q.data!.nextExam.exam_date, i18n.language)}
                </Text>
                <Pill label={t("adminExams.scheduled")} color={statusColor("scheduled")} />
              </View>
            ) : (
              <Muted>{t("dashboard.noExam")}</Muted>
            )}
          </Card>

          {/* Next driving session (only when the candidate has one) */}
          {q.data!.nextDrivingSession ? (
            <Card style={{ borderColor: colors.secondary + "55" }}>
              <Text style={styles_h}>{t("dashboard.nextDriving")}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={{ flex: 1, paddingEnd: spacing(3) }}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.text }}>
                    {formatDate(q.data!.nextDrivingSession.date, i18n.language)}
                  </Text>
                  <Muted>
                    {fmtMin(q.data!.nextDrivingSession.start_min)}–{fmtMin(q.data!.nextDrivingSession.end_min)}
                    {q.data!.nextDrivingSession.car_name ? ` · ${q.data!.nextDrivingSession.car_name}` : ""}
                  </Muted>
                </View>
                <Pill label={t("adminExams.scheduled")} color={colors.secondary} />
              </View>
            </Card>
          ) : null}

          {/* Actions */}
          <View style={{ gap: spacing(3), marginTop: spacing(1) }}>
            <Button title={t("dashboard.startQuiz")} onPress={() => router.push("/(candidate)/(tabs)/quiz")} />
            <Button title={t("dashboard.browseCourses")} variant="secondary" onPress={() => router.push("/(candidate)/(tabs)/courses")} />
          </View>

          {/* Per-chapter */}
          <Text style={[styles_h, { marginTop: spacing(5), marginBottom: spacing(2) }]}>{t("dashboard.perChapter")}</Text>
          {q.data!.perChapterStats.filter((c) => c.count > 0).length === 0 ? (
            <Card><Muted>{t("common.empty")}</Muted></Card>
          ) : (
            q.data!.perChapterStats
              .filter((c) => c.count > 0)
              .map((c) => (
                <Card key={c.key} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: spacing(3) }}>
                  <View style={{ flex: 1, paddingEnd: spacing(3) }}>
                    <Text style={{ fontFamily: fonts.medium, color: colors.text }} numberOfLines={1}>{c.label}</Text>
                    <Muted>{c.count} {t("dashboard.attempts")}</Muted>
                  </View>
                  <ProgressRing value={c.avgScore} size={56} stroke={6} />
                </Card>
              ))
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <View>
      <Text style={{ fontFamily: fonts.bold, fontSize: 22, color: colors.primary }}>{value}</Text>
      <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted }}>{label}</Text>
    </View>
  );
}

const styles_h = { fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginBottom: spacing(2) } as const;
