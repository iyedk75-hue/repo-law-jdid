import React, { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { candidateApi } from "@/api/endpoints";
import { useAuth } from "@/auth/AuthContext";
import { colors, fonts, radius, spacing } from "@/theme";
import { formatDate } from "@/lib/format";

const AMBER = "#c2410c";
const AMBER_BG = "#fff7ed";
const fmtMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

type Reminder = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  dateLine: string;
  timeLine?: string;
  subLine?: string;
  prepare: string;
};

// Shown once per login (mirrors the web sessionStorage gate). Reset on logout.
let lastShownUserId: string | null = null;

/**
 * Candidate entry pop-ups, mirroring the web: on entering the app, surface the
 * upcoming exam and the upcoming driving lesson — one card at a time, once per
 * login. Shares the dashboard query cache (no extra request).
 */
export function EntryReminders() {
  const { isCandidate, user } = useAuth();
  const { t, i18n } = useTranslation();
  const [queue, setQueue] = useState<Reminder[]>([]);
  const [idx, setIdx] = useState(0);

  const q = useQuery({
    queryKey: ["candidate", "dashboard"],
    queryFn: candidateApi.dashboard,
    enabled: isCandidate,
  });

  useEffect(() => {
    if (!user) lastShownUserId = null; // reset gate on logout
  }, [user]);

  useEffect(() => {
    if (!isCandidate || !user || !q.data || lastShownUserId === user.id) return;
    const items: Reminder[] = [];

    if (q.data.nextExam) {
      items.push({
        icon: "notifications-outline",
        title: t("examPopup.title"),
        message: t("examPopup.message"),
        dateLine: formatDate(q.data.nextExam.exam_date, i18n.language),
        prepare: t("examPopup.prepare"),
      });
    }
    if (q.data.nextDrivingSession) {
      const ds = q.data.nextDrivingSession;
      items.push({
        icon: "car-sport-outline",
        title: t("drivingPopup.title"),
        message: t("drivingPopup.message"),
        dateLine: formatDate(ds.date, i18n.language),
        timeLine: `${fmtMin(ds.start_min)} – ${fmtMin(ds.end_min)}`,
        subLine: ds.car_name ? t("drivingPopup.car", { name: ds.car_name }) : undefined,
        prepare: t("drivingPopup.prepare"),
      });
    }

    if (items.length) {
      lastShownUserId = user.id;
      setQueue(items);
      setIdx(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCandidate, user?.id, q.data]);

  const current = queue[idx];
  if (!current) return null;

  const next = () => {
    if (idx + 1 < queue.length) setIdx(idx + 1);
    else setQueue([]);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={next}>
      <Pressable onPress={next} style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.55)", alignItems: "center", justifyContent: "center", padding: spacing(6) }}>
        <Pressable onPress={() => {}} style={{ width: "100%", maxWidth: 380, backgroundColor: colors.surface, borderRadius: 24, padding: spacing(6) }}>
          <Pressable onPress={next} hitSlop={10} style={{ position: "absolute", top: spacing(3), right: spacing(3), padding: 4 }}>
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </Pressable>

          <View style={{ alignSelf: "center", width: 56, height: 56, borderRadius: 16, backgroundColor: AMBER_BG, alignItems: "center", justifyContent: "center", marginBottom: spacing(4) }}>
            <Ionicons name={current.icon} size={28} color={AMBER} />
          </View>

          <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.text, textAlign: "center" }}>{current.title}</Text>
          <Text style={{ fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted, textAlign: "center", marginTop: spacing(2) }}>{current.message}</Text>

          <View style={{ backgroundColor: AMBER_BG, borderRadius: radius.lg, paddingVertical: spacing(3.5), paddingHorizontal: spacing(4), marginTop: spacing(3), alignItems: "center" }}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: AMBER }}>{current.dateLine}</Text>
            {current.timeLine ? <Text style={{ fontFamily: fonts.medium, fontSize: 14, color: AMBER }}>{current.timeLine}</Text> : null}
            {current.subLine ? <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: AMBER, opacity: 0.85, marginTop: 2 }}>{current.subLine}</Text> : null}
          </View>

          <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, textAlign: "center", marginTop: spacing(3) }}>{current.prepare}</Text>

          <Pressable onPress={next} style={{ marginTop: spacing(5), backgroundColor: colors.secondary, borderRadius: radius.md, paddingVertical: spacing(3.5), alignItems: "center" }}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.textInverse }}>
              {queue.length > 1 && idx + 1 < queue.length ? t("common.confirm") : t("drivingPopup.understood")}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
