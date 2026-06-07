import React, { useCallback, useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { candidateApi } from "@/api/endpoints";
import { Button, Card, EmptyState, ErrorView, Loader, Muted, Screen } from "@/components/ui";
import { ScreenHeader } from "@/components/ScreenHeader";
import { AudioPlayer } from "@/components/AudioPlayer";
import { colors, fonts, radius, spacing } from "@/theme";
import { mediaUrl } from "@/config";
import type { QuizState } from "@/api/types";
import type { ApiError } from "@/api/client";
import { Ionicons } from "@expo/vector-icons";

const TIMEOUT_SENTINEL = "__timeout_no_answer__";

export default function QuizScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [state, setState] = useState<QuizState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (chapter = "") => {
    setLoading(true);
    setError(null);
    try {
      setState(await candidateApi.quizState(chapter));
    } catch (e) {
      setError((e as unknown as ApiError).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load("");
    }, [load])
  );

  async function start(chapter: string) {
    setBusy(true);
    setSelected(null);
    try {
      setState(await candidateApi.quizStart(chapter));
    } catch (e) {
      setError((e as unknown as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(answer: string) {
    if (busy) return;
    setBusy(true);
    try {
      const next = await candidateApi.quizSubmit(state!.question!.id, answer);
      setSelected(null);
      setState(next);
    } catch (e) {
      setError((e as unknown as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    try {
      setState(await candidateApi.quizCancel());
      setSelected(null);
    } catch {
      await load("");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Screen><ScreenHeader title={t("tabs.quiz")} /><Loader /></Screen>;
  if (error && !state) return <Screen><ScreenHeader title={t("tabs.quiz")} /><ErrorView message={error} onRetry={() => load("")} /></Screen>;

  // Active question
  if (state?.question) {
    return (
      <Screen>
        <ScreenHeader title={state.session?.chapter_label ?? t("tabs.quiz")} />
        <QuestionView
          state={state}
          selected={selected}
          onSelect={setSelected}
          busy={busy}
          onSubmit={() => submit(selected ?? TIMEOUT_SENTINEL)}
          onTimeout={() => submit(TIMEOUT_SENTINEL)}
          onCancel={cancel}
        />
      </Screen>
    );
  }

  // Completed
  if (state?.completedSession) {
    const cs = state.completedSession;
    return (
      <Screen>
        <ScreenHeader title={t("quiz.completed")} />
        <ScrollView contentContainerStyle={{ padding: spacing(5), alignItems: "center" }}>
          <View style={{ width: 130, height: 130, borderRadius: 65, backgroundColor: colors.primary + "12", alignItems: "center", justifyContent: "center", marginVertical: spacing(6) }}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 34, color: colors.primary }}>{cs.score}/{cs.total}</Text>
          </View>
          <Text style={{ fontFamily: fonts.bold, fontSize: 20, color: colors.text, marginBottom: spacing(6) }}>
            {t("quiz.yourScore", { score: cs.score, total: cs.total })}
          </Text>
          <Button title={t("quiz.retake")} onPress={() => load("")} style={{ alignSelf: "stretch", marginBottom: spacing(3) }} />
          <Button title={t("quiz.viewHistory")} variant="secondary" onPress={() => router.push("/(candidate)/quiz-history")} style={{ alignSelf: "stretch" }} />
        </ScrollView>
      </Screen>
    );
  }

  // Chapter list
  const chapters = state?.availableChapters ?? {};
  const keys = Object.keys(chapters);
  return (
    <Screen>
      <ScreenHeader title={t("tabs.quiz")} subtitle={t("quiz.chooseChapter")} right={
        <Pressable onPress={() => router.push("/(candidate)/quiz-history")} hitSlop={10}>
          <Ionicons name="time-outline" size={24} color={colors.textInverse} />
        </Pressable>
      } />
      {keys.length === 0 ? (
        <EmptyState text={t("quiz.noQuestions")} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing(4) }}>
          {keys.map((key) => {
            const c = chapters[key];
            return (
              <Card key={key} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={{ flex: 1, paddingEnd: spacing(3) }}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.text }} numberOfLines={2}>{c.label}</Text>
                  <Muted>
                    {t("quiz.questions", { count: c.count })}
                    {c.attempts > 0 ? ` · ${t("quiz.attempts", { count: c.attempts })}` : ""}
                    {c.average_percentage != null ? ` · ${t("quiz.avg", { value: c.average_percentage })}` : ""}
                  </Muted>
                </View>
                <Button title={t("quiz.start")} onPress={() => start(key)} loading={busy} style={{ paddingHorizontal: spacing(4), minHeight: 42 }} />
              </Card>
            );
          })}
        </ScrollView>
      )}
    </Screen>
  );
}

function QuestionView({
  state, selected, onSelect, busy, onSubmit, onTimeout, onCancel,
}: {
  state: QuizState;
  selected: string | null;
  onSelect: (o: string) => void;
  busy: boolean;
  onSubmit: () => void;
  onTimeout: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const question = state.question!;
  const progress = state.progress!;
  const [secondsLeft, setSecondsLeft] = useState(question.response_time_seconds);
  const timeoutFired = useRef(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Keep the latest onTimeout without re-running the countdown effect.
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  // Reset + run the countdown each time the question changes. The updater is
  // kept pure (no side effects) — the timeout is fired from the effect below.
  useEffect(() => {
    setSecondsLeft(question.response_time_seconds);
    timeoutFired.current = false;
    intervalRef.current = setInterval(() => {
      setSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  // When the countdown reaches 0, auto-submit once (in an effect, never during render).
  useEffect(() => {
    if (secondsLeft === 0 && !timeoutFired.current) {
      timeoutFired.current = true;
      if (intervalRef.current) clearInterval(intervalRef.current);
      onTimeoutRef.current();
    }
  }, [secondsLeft]);

  const img = mediaUrl(question.image_url);
  const answeredOfTotal = `${progress.answered + 1} / ${progress.total}`;
  const isFirst = progress.answered === 0;

  return (
    <ScrollView contentContainerStyle={{ padding: spacing(4) }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing(3) }}>
        <Text style={{ fontFamily: fonts.medium, color: colors.textMuted }}>{answeredOfTotal}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Ionicons name="timer-outline" size={16} color={secondsLeft <= 5 ? colors.error : colors.textMuted} />
          <Text style={{ fontFamily: fonts.bold, color: secondsLeft <= 5 ? colors.error : colors.text }}>{t("quiz.timeLeft", { seconds: secondsLeft })}</Text>
        </View>
      </View>

      <Card>
        <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: colors.text, lineHeight: 28 }}>{question.question_text}</Text>
        {img ? <Image source={{ uri: img }} style={{ width: "100%", aspectRatio: 16 / 10, borderRadius: radius.md, marginTop: spacing(3) }} resizeMode="cover" /> : null}
        {question.audio_url ? <View style={{ marginTop: spacing(3) }}><AudioPlayer url={question.audio_url} /></View> : null}
      </Card>

      <View style={{ gap: spacing(2.5), marginTop: spacing(2) }}>
        {question.options.map((o) => {
          const active = selected === o.option_id;
          return (
            <Pressable
              key={o.option_id}
              onPress={() => onSelect(o.option_id)}
              style={{
                flexDirection: "row", alignItems: "center", gap: spacing(3),
                backgroundColor: active ? colors.primary + "12" : colors.surface,
                borderWidth: 1.5, borderColor: active ? colors.primary : colors.border,
                borderRadius: radius.md, padding: spacing(4),
              }}
            >
              <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: active ? colors.primary : colors.border, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: fonts.bold, color: active ? colors.primary : colors.textMuted }}>{o.option_id.toUpperCase()}</Text>
              </View>
              <Text style={{ flex: 1, fontFamily: fonts.regular, fontSize: 16, color: colors.text }}>{o.text}</Text>
            </Pressable>
          );
        })}
      </View>

      <Button title={t("quiz.submit")} onPress={onSubmit} loading={busy} disabled={!selected} style={{ marginTop: spacing(5) }} />
      {isFirst ? (
        <Button title={t("quiz.cancel")} variant="ghost" onPress={onCancel} style={{ marginTop: spacing(3) }} />
      ) : null}
    </ScrollView>
  );
}
