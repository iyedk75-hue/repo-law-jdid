import React, { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Audio, AVPlaybackStatus } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import { colors, fonts, radius, spacing } from "@/theme";
import { mediaUrl } from "@/config";
import { mmss } from "@/lib/format";

/** Inline audio player with play/pause, seek bar and speed control. */
export function AudioPlayer({ url, title }: { url?: string | null; title?: string }) {
  const soundRef = useRef<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [loading, setLoading] = useState(false);

  const src = mediaUrl(url);

  useEffect(() => {
    Audio.setAudioModeAsync({ playsInSilentModeIOS: true }).catch(() => undefined);
    return () => {
      soundRef.current?.unloadAsync().catch(() => undefined);
    };
  }, []);

  const onStatus = (status: AVPlaybackStatus) => {
    if (!status.isLoaded) return;
    setPosition(status.positionMillis ?? 0);
    setDuration(status.durationMillis ?? 0);
    setIsPlaying(status.isPlaying);
    if (status.didJustFinish) {
      setIsPlaying(false);
      soundRef.current?.setPositionAsync(0);
    }
  };

  async function toggle() {
    if (!src) return;
    try {
      if (!soundRef.current) {
        setLoading(true);
        const { sound } = await Audio.Sound.createAsync({ uri: src }, { shouldPlay: true, rate }, onStatus);
        soundRef.current = sound;
        setLoading(false);
      } else if (isPlaying) {
        await soundRef.current.pauseAsync();
      } else {
        await soundRef.current.playAsync();
      }
    } catch {
      setLoading(false);
    }
  }

  async function cycleRate() {
    const next = rate >= 2 ? 0.75 : rate + 0.25;
    setRate(next);
    await soundRef.current?.setRateAsync(next, true);
  }

  const pct = duration > 0 ? (position / duration) * 100 : 0;

  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing(4) }}>
      {title ? <Text style={{ fontFamily: fonts.medium, color: colors.text, marginBottom: spacing(3) }}>{title}</Text> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing(3) }}>
        <Pressable onPress={toggle} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={loading ? "hourglass-outline" : isPlaying ? "pause" : "play"} size={24} color={colors.textInverse} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={{ height: 6, backgroundColor: colors.surfaceAlt, borderRadius: 3, overflow: "hidden" }}>
            <View style={{ width: `${pct}%`, height: 6, backgroundColor: colors.secondary }} />
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: spacing(1) }}>
            <Text style={{ fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted }}>{mmss(position / 1000)}</Text>
            <Text style={{ fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted }}>{mmss(duration / 1000)}</Text>
          </View>
        </View>
        <Pressable onPress={cycleRate} style={{ paddingHorizontal: spacing(2.5), paddingVertical: spacing(1.5), borderRadius: radius.pill, backgroundColor: colors.surfaceAlt }}>
          <Text style={{ fontFamily: fonts.medium, fontSize: 12, color: colors.text }}>{rate}x</Text>
        </Pressable>
      </View>
    </View>
  );
}
