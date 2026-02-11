import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  Platform,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import Colors from "@/constants/colors";

interface Operation {
  id: number;
  type: string;
  title: string;
  description: string;
  status: string;
  agentType: string;
  result: string | null;
  createdAt: string;
}

interface Conversation {
  id: number;
  title: string;
  agentType: string;
  createdAt: string;
}

function HistoryItem({ item }: { item: Operation | Conversation }) {
  const isOp = "type" in item;
  const agentType = isOp ? (item as Operation).agentType : (item as Conversation).agentType;
  const agentColor = agentType === "ceo" ? Colors.ceo : agentType === "coo" ? Colors.coo : Colors.analyst;
  const date = new Date(item.createdAt);
  const dateStr = date.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const [expanded, setExpanded] = useState(false);

  return (
    <Pressable
      style={styles.historyItem}
      onPress={() => setExpanded(!expanded)}
    >
      <View style={styles.historyHeader}>
        <View style={[styles.historyIconBg, { backgroundColor: agentColor + "20" }]}>
          <Ionicons
            name={isOp ? "layers" : "chatbubble"}
            size={18}
            color={agentColor}
          />
        </View>
        <View style={styles.historyContent}>
          <Text style={styles.historyTitle} numberOfLines={expanded ? 0 : 1}>
            {item.title}
          </Text>
          <Text style={styles.historyMeta}>
            {agentType?.toUpperCase()} {isOp ? `| ${(item as Operation).type}` : "| Chat"} | {dateStr}
          </Text>
        </View>
        {isOp && (
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor:
                  (item as Operation).status === "completed"
                    ? Colors.success
                    : (item as Operation).status === "failed"
                    ? Colors.danger
                    : Colors.warning,
              },
            ]}
          />
        )}
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={16}
          color={Colors.textMuted}
        />
      </View>
      {expanded && isOp && (item as Operation).description && (
        <View style={styles.expandedContent}>
          <Text style={styles.descLabel}>Description</Text>
          <Text style={styles.descText}>{(item as Operation).description}</Text>
          {(item as Operation).result && (
            <>
              <Text style={styles.descLabel}>Result</Text>
              <Text style={styles.descText} numberOfLines={10}>
                {(item as Operation).result}
              </Text>
            </>
          )}
        </View>
      )}
    </Pressable>
  );
}

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [activeTab, setActiveTab] = useState<"operations" | "conversations">("operations");
  const [searchQuery, setSearchQuery] = useState("");

  const { data: opsData, isLoading: opsLoading, refetch: refetchOps, isRefetching: opsRefetching } = useQuery<Operation[]>({
    queryKey: ["/api/operations"],
  });

  const { data: convData, isLoading: convLoading, refetch: refetchConv, isRefetching: convRefetching } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
  });

  const data = activeTab === "operations" ? opsData : convData;
  const isLoading = activeTab === "operations" ? opsLoading : convLoading;
  const isRefetching = activeTab === "operations" ? opsRefetching : convRefetching;
  const refetch = activeTab === "operations" ? refetchOps : refetchConv;

  const filteredData = data?.filter((item) =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <View style={[styles.headerSection, { paddingTop: insets.top + webTopInset + 16 }]}>
        <Text style={styles.pageTitle}>History</Text>

        <View style={styles.searchContainer}>
          <Ionicons name="search" size={18} color={Colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search history..."
            placeholderTextColor={Colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
            </Pressable>
          )}
        </View>

        <View style={styles.tabRow}>
          <Pressable
            style={[styles.tab, activeTab === "operations" && styles.tabActive]}
            onPress={() => setActiveTab("operations")}
          >
            <Text style={[styles.tabText, activeTab === "operations" && styles.tabTextActive]}>
              Operations
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tab, activeTab === "conversations" && styles.tabActive]}
            onPress={() => setActiveTab("conversations")}
          >
            <Text style={[styles.tabText, activeTab === "conversations" && styles.tabTextActive]}>
              Conversations
            </Text>
          </Pressable>
        </View>
      </View>

      {isLoading ? (
        <ActivityIndicator color={Colors.primary} size="large" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filteredData as any[]}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => <HistoryItem item={item} />}
          contentContainerStyle={[styles.listContent, { paddingBottom: 100 }]}
          showsVerticalScrollIndicator={false}
          scrollEnabled={!!filteredData && filteredData.length > 0}
          refreshControl={
            <RefreshControl
              refreshing={!!isRefetching}
              onRefresh={refetch}
              tintColor={Colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="document-text-outline" size={48} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No {activeTab} yet</Text>
              <Text style={styles.emptySubtext}>
                Your {activeTab} will appear here as you use the AI agents
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerSection: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  pageTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    marginBottom: 16,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
  },
  tabRow: {
    flexDirection: "row",
    gap: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.card,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  tabActive: {
    backgroundColor: Colors.primary + "20",
    borderColor: Colors.primary,
  },
  tabText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textMuted,
  },
  tabTextActive: {
    color: Colors.primary,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  historyItem: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  historyIconBg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  historyContent: {
    flex: 1,
  },
  historyTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginBottom: 2,
  },
  historyMeta: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  expandedContent: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  descLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    textTransform: "uppercase" as const,
    letterSpacing: 1,
    marginBottom: 4,
    marginTop: 8,
  },
  descText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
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
    paddingHorizontal: 40,
  },
});
