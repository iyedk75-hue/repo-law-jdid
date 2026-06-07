import React from "react";
import { ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { adminApi } from "@/api/endpoints";
import { Avatar, Card, ErrorView, Loader, Muted, Pill, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Spark, TrendArea, rampColor } from "@/components/charts";
import { colors, fonts, radius, spacing, statusColor } from "@/theme";
import { formatDate } from "@/lib/format";
import type { ApiError } from "@/api/client";

export default function AdminDashboardScreen() {
  const { t, i18n } = useTranslation();
  const q = useQuery({ queryKey: ["admin", "dashboard"], queryFn: adminApi.dashboard });
  const ins = useQuery({ queryKey: ["admin", "insights"], queryFn: adminApi.insights });

  const k = ins.data?.kpis;
  const pct = (v?: number) => `${Math.round((v ?? 0) * 100)}%`;
  const chapters = (ins.data?.chapters ?? []).slice(0, 5);
  const atRisk = ins.data?.at_risk ?? [];
  const registrations = ins.data?.throughput ?? [];

  return (
    <Screen>
      <ScreenHeader title={t("admin.dashboard")} subtitle={q.data?.schoolName} />
      {q.isLoading ? (
        <Loader />
      ) : q.isError ? (
        <ErrorView message={(q.error as unknown as ApiError)?.message} onRetry={q.refetch} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing(4) }}>
          {/* KPI tiles */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing(3) }}>
            <Kpi label={t("admin.candidateCount")} value={String(k?.candidates?.value ?? q.data!.candidateCount ?? 0)} delta={k?.candidates?.delta} series={k?.candidates?.series} color={colors.primary} />
            <Kpi label={t("admin.avgScore")} value={pct(k?.avg_score?.value)} delta={k?.avg_score?.delta} series={k?.avg_score?.series} color={colors.secondary} />
            <Kpi label={t("admin.completedQuizzes")} value={String(k?.completed_quizzes?.value ?? q.data!.quizSessionsCount ?? 0)} delta={k?.completed_quizzes?.delta} series={k?.completed_quizzes?.series} color={colors.tertiary} />
            <Kpi label={t("admin.examsPassed")} value={String(k?.exams_passed?.value ?? 0)} delta={k?.exams_passed?.delta} series={k?.exams_passed?.series} color={colors.success} />
          </View>

          {q.data!.schoolQuota ? (
            <Card style={{ marginTop: spacing(3) }}>
              <Text style={{ fontFamily: fonts.medium, color: colors.text }}>{t("admin.quota")}</Text>
              <Text style={{ fontFamily: fonts.bold, fontSize: 22, color: colors.secondary, marginTop: spacing(1) }}>
                {q.data!.schoolQuota.current_candidates} / {q.data!.schoolQuota.max_candidates}
              </Text>
            </Card>
          ) : null}

          {/* Registrations trend */}
          {registrations.length > 1 ? (
            <View style={{ marginTop: spacing(5) }}>
              <SectionTitle title={t("admin.registrations")} hint={t("admin.registrationsHint")} />
              <Card>
                <TrendArea data={registrations.map((r) => r.registrations)} color={colors.primary} />
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: spacing(2) }}>
                  {registrations.map((r) => (
                    <Text key={r.period} style={{ fontFamily: fonts.regular, fontSize: 10, color: colors.textMuted }}>{r.period}</Text>
                  ))}
                </View>
              </Card>
            </View>
          ) : null}

          {/* Weakest chapters */}
          {chapters.length ? (
            <View style={{ marginTop: spacing(5) }}>
              <SectionTitle title={t("admin.weakestChapters")} hint={t("admin.weakestChaptersHint")} />
              <Card>
                {chapters.map((c, i) => (
                  <View key={c.key} style={{ marginTop: i ? spacing(3) : 0 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: spacing(1) }}>
                      <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: colors.text, flex: 1 }} numberOfLines={1}>{c.label}</Text>
                      <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: rampColor(c.avg) }}>{pct(c.avg)}</Text>
                    </View>
                    <Bar value={c.avg} />
                  </View>
                ))}
              </Card>
            </View>
          ) : null}

          {/* At-risk candidates */}
          {atRisk.length ? (
            <View style={{ marginTop: spacing(5) }}>
              <SectionTitle title={t("admin.atRisk")} hint={t("admin.atRiskHint")} />
              {atRisk.map((r, i) => (
                <Card key={r.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing(3), paddingVertical: spacing(3) }}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 12, color: colors.textMuted, width: 22 }}>{i + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: fonts.medium, color: colors.text }} numberOfLines={1}>{r.name}</Text>
                    <Muted>{r.next_exam ? `${t("admin.nextExam")}: ${formatDate(r.next_exam, i18n.language)}` : t("admin.noNextExam")}</Muted>
                    <View style={{ marginTop: spacing(1) }}><Bar value={r.avg} /></View>
                  </View>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 14, color: rampColor(r.avg) }}>{pct(r.avg)}</Text>
                </Card>
              ))}
            </View>
          ) : null}

          <Text style={hStyle}>{t("admin.upcomingExams")}</Text>
          {(q.data!.upcomingExamHighlights ?? []).length === 0 ? (
            <Card><Muted>{t("admin.noUpcoming")}</Muted></Card>
          ) : (
            q.data!.upcomingExamHighlights!.map((e) => (
              <Card key={e.id + e.examDate} style={{ flexDirection: "row", alignItems: "center", gap: spacing(3) }}>
                <Avatar uri={e.profile_avatar_url} name={e.userName} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.medium, color: colors.text }}>{e.userName}</Text>
                  <Muted>{formatDate(e.examDate, i18n.language)}</Muted>
                </View>
                <Pill label={t("adminExams.scheduled")} color={statusColor("scheduled")} />
              </Card>
            ))
          )}

          <Text style={hStyle}>{t("admin.recentCandidates")}</Text>
          {(q.data!.recentCandidates ?? []).map((c) => (
            <Card key={c.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing(3), paddingVertical: spacing(3) }}>
              <Avatar uri={c.profile_avatar_url} name={c.name ?? c.userName} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.medium, color: colors.text }}>{c.name ?? c.userName}</Text>
                {c.email ? <Muted>{c.email}</Muted> : null}
              </View>
            </Card>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

function Kpi({ label, value, delta, series, color }: { label: string; value: string; delta?: number | null; series?: number[]; color: string }) {
  return (
    <Card style={{ flexGrow: 1, flexBasis: "45%", marginBottom: 0 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 24, color }}>{value}</Text>
        <DeltaPill delta={delta} />
      </View>
      <Muted>{label}</Muted>
      <View style={{ marginTop: spacing(2) }}><Spark data={series} color={color} /></View>
    </Card>
  );
}

function DeltaPill({ delta }: { delta?: number | null }) {
  if (delta == null || !isFinite(delta)) return null;
  const up = delta >= 0;
  const c = up ? colors.success : colors.error;
  return (
    <View style={{ backgroundColor: c + "1a", borderRadius: radius.pill, paddingHorizontal: spacing(2), paddingVertical: 2 }}>
      <Text style={{ fontFamily: fonts.bold, fontSize: 11, color: c }}>{up ? "▲" : "▼"} {Math.abs(Math.round(delta * 100))}%</Text>
    </View>
  );
}

function Bar({ value }: { value: number }) {
  const pct = Math.max(2, Math.min(100, Math.round(value * 100)));
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, overflow: "hidden" }}>
      <View style={{ width: `${pct}%`, height: 6, borderRadius: 3, backgroundColor: rampColor(value) }} />
    </View>
  );
}

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={{ marginBottom: spacing(2) }}>
      <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.text }}>{title}</Text>
      {hint ? <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted }}>{hint}</Text> : null}
    </View>
  );
}

const hStyle = { fontFamily: fonts.bold, fontSize: 16, color: colors.text, marginTop: spacing(5), marginBottom: spacing(2) } as const;
