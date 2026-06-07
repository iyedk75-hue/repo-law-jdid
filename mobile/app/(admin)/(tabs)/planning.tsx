import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { adminApi } from "@/api/endpoints";
import { Button, EmptyState, ErrorView, Field, Loader, Muted, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useToast } from "@/components/Toast";
import { colors, fonts, radius, spacing } from "@/theme";
import type { ApiError } from "@/api/client";
import type { DrivingSession, PlanningCar } from "@/api/types";

const DAY_START = 8 * 60;
const DAY_END = 20 * 60;
const STEP = 30;
const ROW_H = 40;
const ROWS = (DAY_END - DAY_START) / STEP;
const PALETTE = ["#2563eb", "#9d4300", "#059669", "#7c3aed", "#dc2626", "#0891b2"];
const DURATIONS = [30, 60, 90, 120];

const pad = (n: number) => String(n).padStart(2, "0");
const fmt = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const shiftDate = (s: string, delta: number) => {
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};

type LessonDraft =
  | { mode: "create"; carId: string; startMin: number; candidate: { id: string; name: string } | null; note: string }
  | { mode: "edit"; id: string; carId: string; startMin: number; endMin: number; candidate: { id: string; name: string }; note: string; status: string };

export default function PlanningScreen() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const locale = i18n.language === "ar" ? "ar-TN" : "fr-FR";

  const [date, setDate] = useState(todayStr());
  const [carId, setCarId] = useState<string | null>(null);
  const [lesson, setLesson] = useState<LessonDraft | null>(null);
  const [carModal, setCarModal] = useState(false);

  const q = useQuery({
    queryKey: ["admin", "planning", date],
    queryFn: () => adminApi.planningDay(date),
  });

  useFocusEffect(useCallback(() => { q.refetch(); }, [date]));

  const cars = q.data?.cars ?? [];
  // Keep a valid selected car.
  useEffect(() => {
    if (cars.length && (!carId || !cars.find((c) => c.id === carId))) setCarId(cars[0].id);
  }, [cars, carId]);

  const selectedCar = cars.find((c) => c.id === carId) || null;
  const sessions = useMemo(
    () => (q.data?.sessions ?? []).filter((s) => s.car_id === carId),
    [q.data, carId]
  );

  const dateLabel = useMemo(() => {
    const [y, m, d] = date.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  }, [date, locale]);

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "planning", date] });

  return (
    <Screen>
      <ScreenHeader
        title={t("planning.title")}
        subtitle={dateLabel}
        right={
          <Pressable onPress={() => setCarModal(true)} hitSlop={10}>
            <Ionicons name="add-circle" size={28} color={colors.textInverse} />
          </Pressable>
        }
      />

      {/* Date nav */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing(4), paddingVertical: spacing(2.5) }}>
        <Pressable onPress={() => setDate((d) => shiftDate(d, -1))} hitSlop={8}><Ionicons name="chevron-back" size={22} color={colors.primary} /></Pressable>
        <Pressable onPress={() => setDate(todayStr())} style={{ paddingHorizontal: spacing(3), paddingVertical: spacing(1), borderRadius: radius.pill, backgroundColor: colors.surfaceAlt }}>
          <Text style={{ fontFamily: fonts.medium, color: colors.text }}>{t("planning.today")}</Text>
        </Pressable>
        <Pressable onPress={() => setDate((d) => shiftDate(d, 1))} hitSlop={8}><Ionicons name="chevron-forward" size={22} color={colors.primary} /></Pressable>
      </View>

      {q.isLoading ? (
        <Loader />
      ) : q.isError ? (
        <ErrorView message={(q.error as unknown as ApiError)?.message} onRetry={q.refetch} />
      ) : cars.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: spacing(6) }}>
          <Ionicons name="car-outline" size={44} color={colors.textMuted} />
          <Muted style={{ textAlign: "center", marginVertical: spacing(3) }}>{t("planning.no_cars")}</Muted>
          <Button title={t("planning.add_car")} onPress={() => setCarModal(true)} />
        </View>
      ) : (
        <>
          {/* Car selector — the active chip is filled with the car colour for clarity */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing(4), gap: spacing(2.5), paddingVertical: spacing(1) }}>
            {cars.map((car) => {
              const active = car.id === carId;
              return (
                <Pressable
                  key={car.id}
                  onPress={() => setCarId(car.id)}
                  style={{
                    flexShrink: 0, flexDirection: "row", alignItems: "center", gap: 7,
                    paddingHorizontal: spacing(4), paddingVertical: spacing(2.5), borderRadius: radius.pill,
                    borderWidth: 1.5, borderColor: car.color,
                    backgroundColor: active ? car.color : car.color + "12",
                  }}
                >
                  <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: active ? "#fff" : car.color }} />
                  <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: active ? "#fff" : colors.text }}>{car.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Selected car header (name + plate) */}
          {selectedCar && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing(2), paddingHorizontal: spacing(4), marginTop: spacing(2) }}>
              <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: selectedCar.color }} />
              <Text style={{ fontFamily: fonts.bold, color: colors.text }}>{selectedCar.name}</Text>
              {selectedCar.plate ? <Muted>· {selectedCar.plate}</Muted> : null}
            </View>
          )}

          {/* Day grid for the selected car */}
          <ScrollView contentContainerStyle={{ paddingHorizontal: spacing(4), paddingBottom: spacing(8) }}>
            {selectedCar && (
              <DayColumn
                car={selectedCar}
                sessions={sessions}
                onSlot={(startMin) => setLesson({ mode: "create", carId: selectedCar.id, startMin, candidate: null, note: "" })}
                onBar={(s) => setLesson({ mode: "edit", id: s.id, carId: s.car_id, startMin: s.start_min, endMin: s.end_min, candidate: { id: s.user_id, name: s.user_name || "" }, note: s.note || "", status: s.status })}
              />
            )}
          </ScrollView>
        </>
      )}

      {lesson && selectedCar && (
        <LessonModal
          date={date}
          car={selectedCar}
          draft={lesson}
          onClose={() => setLesson(null)}
          onDone={() => { setLesson(null); refresh(); }}
        />
      )}
      {carModal && (
        <CarsManagerModal
          onClose={() => setCarModal(false)}
          onChanged={(newId) => { refresh(); if (newId) setCarId(newId); }}
        />
      )}
    </Screen>
  );
}

function DayColumn({ car, sessions, onSlot, onBar }: { car: PlanningCar; sessions: DrivingSession[]; onSlot: (m: number) => void; onBar: (s: DrivingSession) => void }) {
  const rows = Array.from({ length: ROWS });
  return (
    <View style={{ flexDirection: "row", marginTop: spacing(2), borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.surface }}>
      {/* time rail */}
      <View style={{ width: 48, backgroundColor: colors.surfaceAlt + "55" }}>
        {rows.map((_, i) => {
          const m = DAY_START + i * STEP;
          return (
            <View key={i} style={{ height: ROW_H, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: m % 60 === 0 ? colors.border : colors.surfaceAlt }}>
              {m % 60 === 0 ? <Text style={{ fontFamily: fonts.bold, fontSize: 10, color: colors.textMuted, paddingHorizontal: 4, paddingTop: 2, textAlign: "right" }}>{fmt(m)}</Text> : null}
            </View>
          );
        })}
      </View>
      {/* lessons */}
      <View style={{ flex: 1, position: "relative", height: ROWS * ROW_H }}>
        {rows.map((_, i) => (
          <Pressable
            key={i}
            onPress={() => onSlot(DAY_START + i * STEP)}
            style={{ position: "absolute", left: 0, right: 0, top: i * ROW_H, height: ROW_H, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: (DAY_START + i * STEP) % 60 === 0 ? colors.border : colors.surfaceAlt }}
          />
        ))}
        {sessions.map((s) => {
          const top = ((s.start_min - DAY_START) / STEP) * ROW_H;
          const height = ((s.end_min - s.start_min) / STEP) * ROW_H;
          const cancelled = s.status === "cancelled";
          return (
            <Pressable
              key={s.id}
              onPress={() => onBar(s)}
              style={{ position: "absolute", left: 4, right: 4, top: top + 2, height: Math.max(height - 4, 24), borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: cancelled ? "#94a3b8" : car.color, opacity: cancelled ? 0.7 : 1, justifyContent: "center" }}
            >
              <Text numberOfLines={1} style={{ fontFamily: fonts.bold, fontSize: 12, color: "#fff" }}>{s.user_name}</Text>
              <Text numberOfLines={1} style={{ fontFamily: fonts.regular, fontSize: 10, color: "#fff", opacity: 0.9 }}>{fmt(s.start_min)}–{fmt(s.end_min)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/* ── Add / edit lesson modal ───────────────────────────────────── */
function LessonModal({ date, car, draft, onClose, onDone }: { date: string; car: PlanningCar; draft: LessonDraft; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const isEdit = draft.mode === "edit";
  const [candidate, setCandidate] = useState(draft.candidate);
  const [startMin] = useState(draft.startMin);
  const [endMin, setEndMin] = useState(isEdit ? (draft as any).endMin : Math.min(draft.startMin + 60, DAY_END));
  const [status, setStatus] = useState(isEdit ? (draft as any).status : "scheduled");
  const [note, setNote] = useState(draft.note);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ id: string; name: string; email?: string | null; phone?: string | null }[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const id = setTimeout(async () => {
      setSearching(true);
      try { const data = await adminApi.candidates({ q: query.trim(), per_page: 15 }); setResults(data.candidates.data); }
      catch { setResults([]); } finally { setSearching(false); }
    }, 300);
    return () => clearTimeout(id);
  }, [query]);

  const save = async () => {
    if (!candidate) { setError(t("planning.pick_candidate")); return; }
    setSaving(true); setError(null);
    try {
      if (isEdit) {
        await adminApi.updateSession((draft as any).id, { start_min: startMin, end_min: endMin, status, note: note || undefined });
      } else {
        await adminApi.createSession({ car_id: car.id, user_id: candidate.id, date, start_min: startMin, end_min: endMin, note: note || undefined });
      }
      toast.success(t("planning.saved"));
      onDone();
    } catch (e) {
      const err = e as ApiError;
      const m = err.status === 409 ? t("planning.overlap") : err.message;
      setError(m);
      toast.error(m);
    } finally { setSaving(false); }
  };

  const remove = () => {
    Alert.alert(t("planning.title"), t("planning.delete_confirm"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("planning.delete"), style: "destructive",
        onPress: async () => {
          try { await adminApi.deleteSession((draft as any).id); toast.success(t("planning.lesson_deleted")); onDone(); }
          catch (e) { const m = (e as ApiError).message; setError(m); toast.error(m); }
        },
      },
    ]);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: spacing(5), maxHeight: "88%" }}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.text, marginBottom: spacing(3) }}>
              {isEdit ? t("planning.edit_lesson") : t("planning.add_lesson")}
            </Text>

            {/* Candidate */}
            <Text style={{ fontFamily: fonts.medium, color: colors.text, marginBottom: spacing(1.5) }}>{t("planning.candidate")}</Text>
            {candidate ? (
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.primary + "12", borderRadius: radius.md, paddingHorizontal: spacing(3), paddingVertical: spacing(2.5), marginBottom: spacing(3) }}>
                <Text style={{ fontFamily: fonts.medium, color: colors.primary }}>{candidate.name}</Text>
                {!isEdit && <Pressable onPress={() => setCandidate(null)}><Ionicons name="close" size={18} color={colors.primary} /></Pressable>}
              </View>
            ) : (
              <>
                <TextInput value={query} onChangeText={setQuery} placeholder={t("planning.search_candidate")} placeholderTextColor={colors.textMuted}
                  style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing(3), paddingVertical: spacing(2.5), fontFamily: fonts.regular, color: colors.text, backgroundColor: colors.surface }} />
                {(searching || results.length > 0) && (
                  <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, marginTop: spacing(1), backgroundColor: colors.surface }}>
                    {searching && <ActivityIndicator style={{ padding: spacing(2) }} color={colors.primary} />}
                    {results.map((c) => (
                      <Pressable key={c.id} onPress={() => { setCandidate({ id: c.id, name: c.name }); setQuery(""); }} style={{ paddingHorizontal: spacing(3), paddingVertical: spacing(2.5), borderTopWidth: 1, borderTopColor: colors.surfaceAlt }}>
                        <Text style={{ fontFamily: fonts.medium, color: colors.text }}>{c.name}</Text>
                        <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted }}>{c.email || c.phone}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </>
            )}

            {/* Time + duration */}
            <Text style={{ fontFamily: fonts.medium, color: colors.text, marginTop: spacing(2), marginBottom: spacing(1.5) }}>
              {fmt(startMin)} · {t("planning.duration")}
            </Text>
            <View style={{ flexDirection: "row", gap: spacing(2), flexWrap: "wrap" }}>
              {DURATIONS.map((d) => {
                const end = Math.min(startMin + d, DAY_END);
                const active = endMin === end;
                return (
                  <Pressable key={d} onPress={() => setEndMin(end)} style={{ paddingHorizontal: spacing(3.5), paddingVertical: spacing(2), borderRadius: radius.pill, borderWidth: 1.5, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : "transparent" }}>
                    <Text style={{ fontFamily: fonts.medium, color: active ? colors.textInverse : colors.textMuted }}>{t("planning.minutes", { count: d })}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Status (edit) */}
            {isEdit && (
              <>
                <Text style={{ fontFamily: fonts.medium, color: colors.text, marginTop: spacing(3), marginBottom: spacing(1.5) }}>{t("planning.status")}</Text>
                <View style={{ flexDirection: "row", gap: spacing(2), flexWrap: "wrap" }}>
                  {(["scheduled", "done", "cancelled"] as const).map((st) => {
                    const active = status === st;
                    return (
                      <Pressable key={st} onPress={() => setStatus(st)} style={{ paddingHorizontal: spacing(3), paddingVertical: spacing(2), borderRadius: radius.pill, borderWidth: 1.5, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary + "14" : "transparent" }}>
                        <Text style={{ fontFamily: fonts.medium, color: active ? colors.primary : colors.textMuted }}>{t(`planning.status_${st}`)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            {/* Note */}
            <View style={{ marginTop: spacing(3) }}>
              <Field label={t("planning.note")} value={note} onChangeText={setNote} multiline />
            </View>

            {error ? <Text style={{ color: colors.error, fontFamily: fonts.regular, marginBottom: spacing(2) }}>{error}</Text> : null}

            <Button title={t("planning.save")} onPress={save} loading={saving} />
            {isEdit && <Button title={t("planning.delete")} variant="danger" onPress={remove} style={{ marginTop: spacing(2) }} />}
            <Button title={t("common.cancel")} variant="ghost" onPress={onClose} style={{ marginTop: spacing(2), marginBottom: spacing(4) }} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/* ── Full car management modal (list + add + edit + retire) ───── */
function CarsManagerModal({ onClose, onChanged }: { onClose: () => void; onChanged: (newId?: string) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [cars, setCars] = useState<PlanningCar[]>([]);
  const [form, setForm] = useState<{ id: string | null; name: string; plate: string; color: string }>({ id: null, name: "", plate: "", color: PALETTE[0] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { const data = await adminApi.cars(); setCars(data.cars.filter((c) => c.is_active !== false)); } catch { setCars([]); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const reset = () => setForm({ id: null, name: "", plate: "", color: PALETTE[0] });

  const save = async () => {
    if (!form.name.trim()) { setError(t("planning.car_name")); return; }
    setSaving(true); setError(null);
    try {
      if (form.id) {
        await adminApi.updateCar(form.id, { name: form.name.trim(), plate: form.plate.trim() || undefined, color: form.color });
        reset(); await load(); onChanged();
      } else {
        const car = await adminApi.createCar({ name: form.name.trim(), plate: form.plate.trim() || undefined, color: form.color });
        reset(); await load(); onChanged(car.id);
      }
      toast.success(t("planning.car_saved"));
    } catch (e) { const m = (e as ApiError).message; setError(m); toast.error(m); } finally { setSaving(false); }
  };

  const retire = (car: PlanningCar) => {
    Alert.alert(t("planning.manage_cars"), t("planning.retire_confirm"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("planning.retire"), style: "destructive",
        onPress: async () => {
          try { await adminApi.deleteCar(car.id); await load(); onChanged(); toast.success(t("planning.car_retired")); }
          catch (e) { const m = (e as ApiError).message; setError(m); toast.error(m); }
        },
      },
    ]);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
        <Pressable onPress={() => {}} style={{ backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: spacing(5), maxHeight: "88%" }}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.text, marginBottom: spacing(3) }}>{t("planning.manage_cars")}</Text>

            {/* Existing cars */}
            {cars.map((c) => (
              <View key={c.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing(3), borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing(3), paddingVertical: spacing(2.5), marginBottom: spacing(2) }}>
                <View style={{ width: 18, height: 18, borderRadius: 5, backgroundColor: c.color }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.medium, color: colors.text }}>{c.name}</Text>
                  {c.plate ? <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted }}>{c.plate}</Text> : null}
                </View>
                <Pressable onPress={() => setForm({ id: c.id, name: c.name, plate: c.plate || "", color: c.color })} hitSlop={8}>
                  <Text style={{ fontFamily: fonts.medium, color: colors.primary }}>{t("planning.edit")}</Text>
                </Pressable>
                <Pressable onPress={() => retire(c)} hitSlop={8}>
                  <Text style={{ fontFamily: fonts.medium, color: colors.error }}>{t("planning.retire")}</Text>
                </Pressable>
              </View>
            ))}

            {/* Add / edit form */}
            <View style={{ marginTop: spacing(3), borderTopWidth: 1, borderTopColor: colors.surfaceAlt, paddingTop: spacing(3) }}>
              <Text style={{ fontFamily: fonts.bold, color: colors.text, marginBottom: spacing(2) }}>
                {form.id ? t("planning.edit") : t("planning.add_car")}
              </Text>
              <Field label={t("planning.car_name")} value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} />
              <Field label={t("planning.car_plate")} value={form.plate} onChangeText={(v) => setForm((f) => ({ ...f, plate: v }))} />
              <View style={{ flexDirection: "row", gap: spacing(2), marginBottom: spacing(4) }}>
                {PALETTE.map((col) => (
                  <Pressable key={col} onPress={() => setForm((f) => ({ ...f, color: col }))} style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: col, borderWidth: 3, borderColor: form.color === col ? colors.text : "transparent" }} />
                ))}
              </View>
              {error ? <Text style={{ color: colors.error, fontFamily: fonts.regular, marginBottom: spacing(2) }}>{error}</Text> : null}
              <Button title={form.id ? t("planning.save") : t("planning.add_car")} onPress={save} loading={saving} />
              {form.id ? <Button title={t("common.cancel")} variant="ghost" onPress={reset} style={{ marginTop: spacing(2) }} /> : null}
            </View>

            <Button title={t("common.close")} variant="ghost" onPress={onClose} style={{ marginTop: spacing(3), marginBottom: spacing(4) }} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
