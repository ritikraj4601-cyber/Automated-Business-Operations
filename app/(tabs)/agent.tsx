import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  TextInput,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { apiRequest, queryClient } from "@/lib/query-client";

type AgentType = "ceo" | "coo" | "analyst";

interface Conversation {
  id: number;
  title: string;
  agentType: string;
  createdAt: string;
}

const agentConfig: Record<AgentType, { label: string; icon: keyof typeof Ionicons.glyphMap; color: string; desc: string }> = {
  ceo: { label: "CEO Agent", icon: "briefcase", color: Colors.ceo, desc: "Strategic decisions & growth" },
  coo: { label: "COO Agent", icon: "construct", color: Colors.coo, desc: "Operations & efficiency" },
  analyst: { label: "Analyst Agent", icon: "analytics", color: Colors.analyst, desc: "Data analysis & insights" },
};

function AgentCard({
  type,
  selected,
  onPress,
}: {
  type: AgentType;
  selected: boolean;
  onPress: () => void;
}) {
  const config = agentConfig[type];
  return (
    <Pressable
      style={[
        styles.agentCard,
        selected && { borderColor: config.color, borderWidth: 2 },
      ]}
      onPress={onPress}
    >
      <View style={[styles.agentIconBg, { backgroundColor: config.color + "20" }]}>
        <Ionicons name={config.icon} size={24} color={config.color} />
      </View>
      <Text style={styles.agentLabel}>{config.label}</Text>
      <Text style={styles.agentDesc}>{config.desc}</Text>
      {selected && (
        <View style={[styles.selectedBadge, { backgroundColor: config.color }]}>
          <Ionicons name="checkmark" size={12} color="#fff" />
        </View>
      )}
    </Pressable>
  );
}

function ConversationItem({ convo, onPress }: { convo: Conversation; onPress: () => void }) {
  const config = agentConfig[(convo.agentType as AgentType) || "ceo"];
  const date = new Date(convo.createdAt);
  const timeStr = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });

  return (
    <Pressable style={styles.convoItem} onPress={onPress}>
      <View style={[styles.convoIcon, { backgroundColor: config.color + "20" }]}>
        <Ionicons name={config.icon} size={18} color={config.color} />
      </View>
      <View style={styles.convoContent}>
        <Text style={styles.convoTitle} numberOfLines={1}>{convo.title}</Text>
        <Text style={styles.convoMeta}>{config.label} | {timeStr}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
    </Pressable>
  );
}

export default function AgentScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [selectedAgent, setSelectedAgent] = useState<AgentType>("ceo");

  const { data: conversations, isLoading } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
  });

  const createConvo = useMutation({
    mutationFn: async () => {
      const config = agentConfig[selectedAgent];
      const res = await apiRequest("POST", "/api/conversations", {
        title: `${config.label} Session`,
        agentType: selectedAgent,
      });
      return res.json();
    },
    onSuccess: (data: Conversation) => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      router.push({ pathname: "/chat/[id]", params: { id: data.id.toString(), agentType: selectedAgent } });
    },
  });

  const deleteConvo = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/conversations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
    },
  });

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + webTopInset + 16, paddingBottom: 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>AI Agents</Text>
        <Text style={styles.pageSubtitle}>Select an agent to start a new session</Text>

        <View style={styles.agentGrid}>
          {(["ceo", "coo", "analyst"] as AgentType[]).map((type) => (
            <AgentCard
              key={type}
              type={type}
              selected={selectedAgent === type}
              onPress={() => {
                setSelectedAgent(type);
                Haptics.selectionAsync();
              }}
            />
          ))}
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.startButton,
            { backgroundColor: agentConfig[selectedAgent].color, opacity: pressed ? 0.9 : 1 },
          ]}
          onPress={() => createConvo.mutate()}
          disabled={createConvo.isPending}
        >
          {createConvo.isPending ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Ionicons name="add" size={20} color="#fff" />
              <Text style={styles.startButtonText}>New {agentConfig[selectedAgent].label} Session</Text>
            </>
          )}
        </Pressable>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Sessions</Text>
          {isLoading ? (
            <ActivityIndicator color={Colors.primary} style={{ marginTop: 20 }} />
          ) : conversations && conversations.length > 0 ? (
            conversations.slice(0, 10).map((convo) => (
              <ConversationItem
                key={convo.id}
                convo={convo}
                onPress={() => {
                  Haptics.selectionAsync();
                  router.push({ pathname: "/chat/[id]", params: { id: convo.id.toString(), agentType: convo.agentType || "ceo" } });
                }}
              />
            ))
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="chatbubbles-outline" size={40} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No sessions yet</Text>
              <Text style={styles.emptySubtext}>Start a new session with any agent above</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  pageTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    marginBottom: 4,
  },
  pageSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginBottom: 20,
  },
  agentGrid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  agentCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  agentIconBg: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  agentLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    textAlign: "center",
  },
  agentDesc: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
    textAlign: "center",
  },
  selectedBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  startButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 14,
    marginBottom: 28,
  },
  startButtonText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginBottom: 12,
  },
  convoItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  convoIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  convoContent: {
    flex: 1,
  },
  convoTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginBottom: 2,
  },
  convoMeta: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  emptySubtext: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
    textAlign: "center",
  },
});
