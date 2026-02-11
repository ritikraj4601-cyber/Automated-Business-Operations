import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  Pressable,
  Platform,
  ActivityIndicator,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { fetch } from "expo/fetch";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
} from "react-native-reanimated";
import Colors from "@/constants/colors";
import { getApiUrl, apiRequest, queryClient } from "@/lib/query-client";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

let messageCounter = 0;
function generateUniqueId(): string {
  messageCounter++;
  return `msg-${Date.now()}-${messageCounter}-${Math.random().toString(36).substr(2, 9)}`;
}

const agentColors: Record<string, string> = {
  ceo: Colors.ceo,
  coo: Colors.coo,
  analyst: Colors.analyst,
};

const agentLabels: Record<string, string> = {
  ceo: "CEO Agent",
  coo: "COO Agent",
  analyst: "Analyst Agent",
};

function MessageBubble({ message, agentType }: { message: Message; agentType: string }) {
  const isUser = message.role === "user";
  const agentColor = agentColors[agentType] || Colors.primary;

  return (
    <View style={[styles.messageBubbleRow, isUser ? styles.userRow : styles.assistantRow]}>
      {!isUser && (
        <View style={[styles.avatarSmall, { backgroundColor: agentColor + "20" }]}>
          <Ionicons
            name={agentType === "ceo" ? "briefcase" : agentType === "coo" ? "construct" : "analytics"}
            size={14}
            color={agentColor}
          />
        </View>
      )}
      <View
        style={[
          styles.messageBubble,
          isUser
            ? [styles.userBubble, { backgroundColor: Colors.primary }]
            : [styles.assistantBubble, { borderColor: agentColor + "30" }],
        ]}
      >
        <Text
          style={[
            styles.messageText,
            isUser ? styles.userText : styles.assistantText,
          ]}
          selectable
        >
          {message.content}
        </Text>
      </View>
    </View>
  );
}

function TypingIndicator({ agentType }: { agentType: string }) {
  const agentColor = agentColors[agentType] || Colors.primary;
  const dot1 = useSharedValue(0.3);
  const dot2 = useSharedValue(0.3);
  const dot3 = useSharedValue(0.3);

  useEffect(() => {
    dot1.value = withRepeat(withSequence(withTiming(1, { duration: 400 }), withTiming(0.3, { duration: 400 })), -1);
    dot2.value = withRepeat(withSequence(withTiming(0.3, { duration: 200 }), withTiming(1, { duration: 400 }), withTiming(0.3, { duration: 400 })), -1);
    dot3.value = withRepeat(withSequence(withTiming(0.3, { duration: 400 }), withTiming(0.3, { duration: 200 }), withTiming(1, { duration: 400 }), withTiming(0.3, { duration: 400 })), -1);
  }, []);

  const dotStyle1 = useAnimatedStyle(() => ({ opacity: dot1.value }));
  const dotStyle2 = useAnimatedStyle(() => ({ opacity: dot2.value }));
  const dotStyle3 = useAnimatedStyle(() => ({ opacity: dot3.value }));

  return (
    <View style={[styles.messageBubbleRow, styles.assistantRow]}>
      <View style={[styles.avatarSmall, { backgroundColor: agentColor + "20" }]}>
        <Ionicons name="flash" size={14} color={agentColor} />
      </View>
      <View style={[styles.typingBubble, { borderColor: agentColor + "30" }]}>
        <Animated.View style={[styles.typingDot, { backgroundColor: agentColor }, dotStyle1]} />
        <Animated.View style={[styles.typingDot, { backgroundColor: agentColor }, dotStyle2]} />
        <Animated.View style={[styles.typingDot, { backgroundColor: agentColor }, dotStyle3]} />
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { id, agentType: agentTypeParam } = useLocalSearchParams<{ id: string; agentType: string }>();
  const agentType = agentTypeParam || "ceo";
  const agentColor = agentColors[agentType] || Colors.primary;

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const initializedRef = useRef(false);

  const { data: convoData } = useQuery<{ messages: Array<{ id: number; role: string; content: string }> }>({
    queryKey: ["/api/conversations", id],
    enabled: !!id,
  });

  useEffect(() => {
    if (convoData?.messages && !initializedRef.current) {
      setMessages(
        convoData.messages.map((m) => ({
          id: generateUniqueId(),
          role: m.role as "user" | "assistant",
          content: m.content,
        }))
      );
      initializedRef.current = true;
    }
  }, [convoData?.messages]);

  async function handleSend(text: string) {
    if (isStreaming || !text.trim()) return;

    const currentMessages = [...messages];
    const userMessage: Message = {
      id: generateUniqueId(),
      role: "user",
      content: text.trim(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText("");
    setIsStreaming(true);
    setShowTyping(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const baseUrl = getApiUrl();
      const response = await fetch(`${baseUrl}api/conversations/${id}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({ content: text.trim() }),
      });

      if (!response.ok) throw new Error("Failed to get response");

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let fullContent = "";
      let buffer = "";
      let assistantAdded = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6);
          if (data === "[DONE]") continue;

          try {
            const parsed = JSON.parse(data);
            if (parsed.content) {
              fullContent += parsed.content;

              if (!assistantAdded) {
                setShowTyping(false);
                setMessages((prev) => [
                  ...prev,
                  {
                    id: generateUniqueId(),
                    role: "assistant",
                    content: fullContent,
                  },
                ]);
                assistantAdded = true;
              } else {
                setMessages((prev) => {
                  const updated = [...prev];
                  updated[updated.length - 1] = {
                    ...updated[updated.length - 1],
                    content: fullContent,
                  };
                  return updated;
                });
              }
            }
          } catch {}
        }
      }

      queryClient.invalidateQueries({ queryKey: ["/api/operations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
    } catch (error) {
      setShowTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: generateUniqueId(),
          role: "assistant",
          content: "I encountered an error processing your request. Please try again.",
        },
      ]);
    } finally {
      setIsStreaming(false);
      setShowTyping(false);
    }
  }

  const reversedMessages = [...messages].reverse();

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + webTopInset + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </Pressable>
        <View style={styles.headerCenter}>
          <View style={[styles.headerDot, { backgroundColor: agentColor }]} />
          <Text style={styles.headerTitle}>{agentLabels[agentType] || "AI Agent"}</Text>
        </View>
        <View style={styles.headerRight}>
          <View style={[styles.liveBadge, { backgroundColor: Colors.success + "20" }]}>
            <View style={[styles.liveIndicator, { backgroundColor: Colors.success }]} />
            <Text style={styles.liveText}>Active</Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <FlatList
          data={reversedMessages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <MessageBubble message={item} agentType={agentType} />}
          inverted={messages.length > 0}
          ListHeaderComponent={showTyping ? <TypingIndicator agentType={agentType} /> : null}
          contentContainerStyle={styles.messagesList}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <View style={[styles.emptyChatIcon, { backgroundColor: agentColor + "15" }]}>
                <Ionicons
                  name={agentType === "ceo" ? "briefcase" : agentType === "coo" ? "construct" : "analytics"}
                  size={40}
                  color={agentColor}
                />
              </View>
              <Text style={styles.emptyChatTitle}>
                {agentLabels[agentType]} Ready
              </Text>
              <Text style={styles.emptyChatSubtext}>
                {agentType === "ceo"
                  ? "Ask me about strategic decisions, market analysis, and growth strategies"
                  : agentType === "coo"
                  ? "Ask me about operations optimization, processes, and efficiency"
                  : "Ask me to analyze markets, competitors, or business data"}
              </Text>
            </View>
          }
        />

        <View style={[styles.inputContainer, { paddingBottom: Math.max(insets.bottom, 8) + (Platform.OS === "web" ? 34 : 0) }]}>
          <View style={styles.inputWrapper}>
            <TextInput
              ref={inputRef}
              style={styles.textInput}
              placeholder={`Message ${agentLabels[agentType]}...`}
              placeholderTextColor={Colors.textMuted}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={4000}
              blurOnSubmit={false}
            />
            <Pressable
              style={[
                styles.sendButton,
                {
                  backgroundColor: inputText.trim() && !isStreaming ? agentColor : Colors.backgroundTertiary,
                },
              ]}
              onPress={() => {
                handleSend(inputText);
                inputRef.current?.focus();
              }}
              disabled={!inputText.trim() || isStreaming}
            >
              {isStreaming ? (
                <ActivityIndicator color="#fff" size={16} />
              ) : (
                <Ionicons name="arrow-up" size={18} color={inputText.trim() ? "#fff" : Colors.textMuted} />
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
    backgroundColor: Colors.backgroundSecondary,
  },
  backBtn: {
    padding: 8,
  },
  headerCenter: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  headerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  headerRight: {
    minWidth: 40,
    alignItems: "flex-end",
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  liveIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  liveText: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    color: Colors.success,
  },
  messagesList: {
    padding: 16,
    gap: 12,
  },
  messageBubbleRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    maxWidth: "85%" as any,
  },
  userRow: {
    alignSelf: "flex-end",
  },
  assistantRow: {
    alignSelf: "flex-start",
  },
  avatarSmall: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  messageBubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "100%" as any,
  },
  userBubble: {
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    backgroundColor: Colors.card,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  userText: {
    fontFamily: "Inter_400Regular",
    color: "#fff",
  },
  assistantText: {
    fontFamily: "Inter_400Regular",
    color: Colors.text,
  },
  typingBubble: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    gap: 4,
    borderWidth: 1,
  },
  typingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  inputContainer: {
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
    backgroundColor: Colors.backgroundSecondary,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: Colors.card,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
    maxHeight: 100,
    paddingVertical: 4,
  },
  sendButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyChat: {
    alignItems: "center",
    paddingVertical: 60,
    gap: 12,
    transform: [{ scaleY: -1 }],
  },
  emptyChatIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  emptyChatTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
  },
  emptyChatSubtext: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 20,
  },
});
