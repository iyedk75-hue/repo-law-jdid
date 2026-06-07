import React, { useEffect, useRef, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/auth/AuthContext";
import { supportApi } from "@/api/endpoints";
import { colors, fonts, radius, spacing } from "@/theme";
import { NODES, ROOTS, searchEntries, type Option } from "./flow";
import { resolveDest } from "./destinations";

type Msg = { from: "bot" | "user"; text: string };

export function ChatWidget() {
  const { t } = useTranslation();
  const { isCandidate, isSchoolAdmin } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const role: "candidate" | "admin" | null = isCandidate ? "candidate" : isSchoolAdmin ? "admin" : null;

  const [open, setOpen] = useState(false);
  const [nodeId, setNodeId] = useState(role ? ROOTS[role] : "cand_root");
  const [thread, setThread] = useState<Msg[]>([]);
  const [pendingDest, setPendingDest] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (!open || whatsapp !== null) return;
    supportApi.contact().then((d) => setWhatsapp(d?.whatsapp || "")).catch(() => setWhatsapp(""));
  }, [open]);

  useEffect(() => {
    if (open && thread.length === 0 && role) {
      setNodeId(ROOTS[role]);
      setThread([{ from: "bot", text: t(NODES[ROOTS[role]].promptKey) }]);
    }
  }, [open, role]);

  useEffect(() => { scrollRef.current?.scrollToEnd({ animated: true }); }, [thread]);

  if (!role) return null;

  const reset = () => {
    setNodeId(ROOTS[role]);
    setPendingDest(null);
    setQuery("");
    setThread([{ from: "bot", text: t(NODES[ROOTS[role]].promptKey) }]);
  };

  const openWhatsApp = () => {
    const digits = (whatsapp || "").replace(/\D/g, "");
    if (digits) Linking.openURL(`https://wa.me/${digits}`);
  };

  const doNavigate = (dest: string) => {
    setOpen(false);
    setThread([]);
    setPendingDest(null);
    setQuery("");
    router.push(resolveDest(dest, role === "admin") as any);
  };

  const handleOption = (opt: Option) => {
    setQuery("");
    setThread((th) => [...th, { from: "user", text: t(opt.labelKey) }]);
    const a = opt.action;
    if (a.type === "goto") {
      setNodeId(a.node);
      setPendingDest(null);
      setThread((th) => [...th, { from: "bot", text: t(NODES[a.node].promptKey) }]);
    } else if (a.type === "navigate") {
      setPendingDest(a.dest);
      setThread((th) => [...th, { from: "bot", text: t(a.tipKey || "chatbot.default_tip") }]);
    } else if (a.type === "whatsapp") {
      if (whatsapp) { setThread((th) => [...th, { from: "bot", text: t("chatbot.whatsapp_msg") }]); openWhatsApp(); }
      else setThread((th) => [...th, { from: "bot", text: t("chatbot.no_whatsapp") }]);
    } else if (a.type === "restart") {
      reset();
    }
  };

  const results = query.trim() ? searchEntries(query, role, t) : null;
  const options = NODES[nodeId]?.options || [];

  const Chip = ({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) => (
    <Pressable
      onPress={onPress}
      style={{
        borderRadius: radius.pill, borderWidth: 1.5,
        borderColor: primary ? colors.primary : colors.border,
        backgroundColor: primary ? colors.primary : colors.surface,
        paddingHorizontal: spacing(3.5), paddingVertical: spacing(2),
      }}
    >
      <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: primary ? colors.textInverse : colors.text }}>{label}</Text>
    </Pressable>
  );

  return (
    <>
      {/* Floating button (above the tab bar) */}
      <Pressable
        onPress={() => setOpen(true)}
        style={{
          position: "absolute", right: spacing(4), bottom: insets.bottom + 70, zIndex: 50,
          width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary,
          alignItems: "center", justifyContent: "center",
          shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 8,
        }}
      >
        <Ionicons name="chatbubbles" size={26} color={colors.textInverse} />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}>
          <Pressable onPress={() => {}} style={{ height: "78%", backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: "hidden" }}>
            {/* Header */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.primary, paddingHorizontal: spacing(4), paddingVertical: spacing(3.5) }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing(2) }}>
                <Ionicons name="chatbubbles-outline" size={20} color={colors.textInverse} />
                <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.textInverse }}>{t("chatbot.title")}</Text>
              </View>
              <View style={{ flexDirection: "row", gap: spacing(2) }}>
                <Pressable onPress={reset} hitSlop={8}><Ionicons name="refresh" size={20} color={colors.textInverse} /></Pressable>
                <Pressable onPress={() => setOpen(false)} hitSlop={8}><Ionicons name="close" size={22} color={colors.textInverse} /></Pressable>
              </View>
            </View>

            {/* Thread */}
            <ScrollView ref={scrollRef} style={{ flex: 1, backgroundColor: colors.surfaceAlt + "40" }} contentContainerStyle={{ padding: spacing(3), gap: spacing(2) }}>
              {thread.map((m, i) => (
                <View
                  key={i}
                  style={{
                    maxWidth: "85%", alignSelf: m.from === "bot" ? "flex-start" : "flex-end",
                    backgroundColor: m.from === "bot" ? colors.surface : colors.primary,
                    borderRadius: 16, paddingHorizontal: spacing(3), paddingVertical: spacing(2.5),
                  }}
                >
                  <Text style={{ fontFamily: fonts.regular, fontSize: 14, color: m.from === "bot" ? colors.text : colors.textInverse }}>{m.text}</Text>
                </View>
              ))}
            </ScrollView>

            {/* Footer */}
            <View style={{ borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface, padding: spacing(3), paddingBottom: insets.bottom + spacing(3) }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing(2), paddingBottom: spacing(2) }}>
                {results ? (
                  results.length ? results.map((e, i) => <Chip key={i} label={t(e.labelKey)} onPress={() => handleOption(e)} />)
                    : <Text style={{ fontFamily: fonts.regular, color: colors.textMuted, padding: spacing(2) }}>{t("chatbot.no_results")}</Text>
                ) : pendingDest ? (
                  <>
                    <Chip label={t("chatbot.open_page")} primary onPress={() => doNavigate(pendingDest)} />
                    <Chip label={t("chatbot.back_to_menu")} onPress={reset} />
                  </>
                ) : (
                  options.map((o, i) => <Chip key={i} label={t(o.labelKey)} onPress={() => handleOption(o)} />)
                )}
              </ScrollView>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t("chatbot.search_placeholder")}
                placeholderTextColor={colors.textMuted}
                style={{ marginTop: spacing(1), borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing(3), paddingVertical: spacing(2.5), fontFamily: fonts.regular, color: colors.text, backgroundColor: colors.surface }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
