import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";

interface DashboardData {
  totalOperations: number;
  completedOperations: number;
  ceoOperations: number;
  cooOperations: number;
  activeAlerts: number;
  recentOperations: Array<{
    id: number;
    type: string;
    title: string;
    status: string;
    agentType: string;
    createdAt: string;
  }>;
}

function StatCard({
  title,
  value,
  icon,
  color,
  subtitle,
}: {
  title: string;
  value: number | string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  subtitle?: string;
}) {
  return (
    <View style={[styles.statCard, { borderLeftColor: color, borderLeftWidth: 3 }]}>
      <View style={styles.statHeader}>
        <View style={[styles.statIconBg, { backgroundColor: color + "20" }]}>
          <Ionicons name={icon} size={18} color={color} />
        </View>
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
      {subtitle && <Text style={styles.statSubtitle}>{subtitle}</Text>}
    </View>
  );
}

function RecentOpItem({
  op,
}: {
  op: DashboardData["recentOperations"][0];
}) {
  const agentColor = op.agentType === "ceo" ? Colors.ceo : op.agentType === "coo" ? Colors.coo : Colors.analyst;
  const statusColor = op.status === "completed" ? Colors.success : op.status === "failed" ? Colors.danger : Colors.warning;

  return (
    <View style={styles.recentItem}>
      <View style={[styles.agentDot, { backgroundColor: agentColor }]} />
      <View style={styles.recentItemContent}>
        <Text style={styles.recentItemTitle} numberOfLines={1}>
          {op.title}
        </Text>
        <Text style={styles.recentItemMeta}>
          {op.agentType?.toUpperCase()} Agent  |  {op.type}
        </Text>
      </View>
      <View style={[styles.statusBadge, { backgroundColor: statusColor + "20" }]}>
        <Text style={[styles.statusText, { color: statusColor }]}>
          {op.status}
        </Text>
      </View>
    </View>
  );
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;

  const { data, isLoading, refetch, isRefetching } = useQuery<DashboardData>({
    queryKey: ["/api/dashboard"],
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
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor={Colors.primary}
          />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>VIER_AI</Text>
            <Text style={styles.subGreeting}>AI Operations Command Center</Text>
          </View>
          <View style={styles.headerBadge}>
            <Ionicons name="pulse" size={16} color={Colors.success} />
            <Text style={styles.headerBadgeText}>Live</Text>
          </View>
        </View>

        <LinearGradient
          colors={[Colors.primary + "30", Colors.secondary + "20"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroBanner}
        >
          <View style={styles.heroContent}>
            <Text style={styles.heroTitle}>Mahila Samaj Kalyan Kendra</Text>
            <Text style={styles.heroSubtitle}>
              Powered by Gemini AI for automated business intelligence
            </Text>
          </View>
          <View style={styles.heroIconContainer}>
            <Ionicons name="flash" size={40} color={Colors.secondary} />
          </View>
        </LinearGradient>

        {isLoading ? (
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <>
            <View style={styles.statsGrid}>
              <StatCard
                title="Total Operations"
                value={data?.totalOperations || 0}
                icon="layers"
                color={Colors.primary}
              />
              <StatCard
                title="Completed"
                value={data?.completedOperations || 0}
                icon="checkmark-circle"
                color={Colors.success}
              />
              <StatCard
                title="CEO Ops"
                value={data?.ceoOperations || 0}
                icon="briefcase"
                color={Colors.ceo}
              />
              <StatCard
                title="COO Ops"
                value={data?.cooOperations || 0}
                icon="construct"
                color={Colors.coo}
              />
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Recent Operations</Text>
                <View style={[styles.countBadge, { backgroundColor: Colors.primary + "20" }]}>
                  <Text style={[styles.countText, { color: Colors.primary }]}>
                    {data?.totalOperations || 0}
                  </Text>
                </View>
              </View>
              {data?.recentOperations && data.recentOperations.length > 0 ? (
                data.recentOperations.map((op) => (
                  <RecentOpItem key={op.id} op={op} />
                ))
              ) : (
                <View style={styles.emptyState}>
                  <Ionicons name="layers-outline" size={40} color={Colors.textMuted} />
                  <Text style={styles.emptyText}>No operations yet</Text>
                  <Text style={styles.emptySubtext}>
                    Start a conversation with your AI agents to create operations
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Active Alerts</Text>
              <View style={styles.alertCard}>
                <Ionicons name="notifications" size={20} color={Colors.warning} />
                <Text style={styles.alertText}>
                  {data?.activeAlerts || 0} active email alerts configured
                </Text>
              </View>
            </View>
          </>
        )}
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
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  greeting: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: 2,
  },
  subGreeting: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  headerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: Colors.success + "15",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  headerBadgeText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.success,
  },
  heroBanner: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  heroContent: {
    flex: 1,
  },
  heroTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  heroIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.secondary + "15",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 12,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    width: "47%" as any,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  statHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  statIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  statValue: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    marginBottom: 2,
  },
  statTitle: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  statSubtitle: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
    marginTop: 2,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginBottom: 12,
  },
  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 12,
  },
  countText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  recentItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  agentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 12,
  },
  recentItemContent: {
    flex: 1,
  },
  recentItemTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginBottom: 2,
  },
  recentItemMeta: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    textTransform: "capitalize" as const,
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
    paddingHorizontal: 20,
  },
  alertCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  alertText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
});
