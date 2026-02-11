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
  Switch,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useMutation } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { apiRequest, queryClient } from "@/lib/query-client";

interface EmailAlert {
  id: number;
  email: string;
  alertType: string;
  enabled: boolean;
  createdAt: string;
}

const alertTypes = [
  { value: "operations", label: "Operation Alerts", desc: "Get notified on operation completion", icon: "layers" as const },
  { value: "analysis", label: "Analysis Reports", desc: "Receive periodic analysis summaries", icon: "analytics" as const },
  { value: "ceo_decisions", label: "CEO Decisions", desc: "Important strategic decision alerts", icon: "briefcase" as const },
  { value: "coo_updates", label: "COO Updates", desc: "Operational efficiency updates", icon: "construct" as const },
];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [email, setEmail] = useState("");
  const [selectedType, setSelectedType] = useState("operations");

  const { data: alerts, isLoading } = useQuery<EmailAlert[]>({
    queryKey: ["/api/email-alerts"],
  });

  const addAlert = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/email-alerts", {
        email,
        alertType: selectedType,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-alerts"] });
      setEmail("");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
  });

  const toggleAlert = useMutation({
    mutationFn: async ({ id, enabled }: { id: number; enabled: boolean }) => {
      const res = await apiRequest("PUT", `/api/email-alerts/${id}`, { enabled });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-alerts"] });
    },
  });

  const deleteAlert = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/email-alerts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-alerts"] });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
        <Text style={styles.pageTitle}>Settings</Text>

        <View style={styles.profileCard}>
          <View style={styles.profileIcon}>
            <Ionicons name="flash" size={28} color={Colors.primary} />
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>VIER_AI Platform</Text>
            <Text style={styles.profileOrg}>Mahila Samaj Kalyan Kendra</Text>
          </View>
          <View style={styles.versionBadge}>
            <Text style={styles.versionText}>v1.0</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Email Alerts</Text>
          <Text style={styles.sectionSubtitle}>
            Configure automated email notifications for AI operations
          </Text>

          <View style={styles.inputSection}>
            <View style={styles.inputRow}>
              <Ionicons name="mail" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.emailInput}
                placeholder="Enter email address"
                placeholderTextColor={Colors.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <Text style={styles.inputLabel}>Alert Type</Text>
            <View style={styles.alertTypeGrid}>
              {alertTypes.map((type) => (
                <Pressable
                  key={type.value}
                  style={[
                    styles.alertTypeCard,
                    selectedType === type.value && styles.alertTypeActive,
                  ]}
                  onPress={() => {
                    setSelectedType(type.value);
                    Haptics.selectionAsync();
                  }}
                >
                  <Ionicons
                    name={type.icon}
                    size={18}
                    color={selectedType === type.value ? Colors.primary : Colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.alertTypeLabel,
                      selectedType === type.value && { color: Colors.primary },
                    ]}
                  >
                    {type.label}
                  </Text>
                  <Text style={styles.alertTypeDesc}>{type.desc}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.addButton,
                { opacity: pressed ? 0.9 : 1 },
                (!email.includes("@")) && { opacity: 0.5 },
              ]}
              onPress={() => {
                if (email.includes("@")) {
                  addAlert.mutate();
                }
              }}
              disabled={!email.includes("@") || addAlert.isPending}
            >
              {addAlert.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="add" size={18} color="#fff" />
                  <Text style={styles.addButtonText}>Add Alert</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Active Alerts</Text>
          {isLoading ? (
            <ActivityIndicator color={Colors.primary} style={{ marginTop: 20 }} />
          ) : alerts && alerts.length > 0 ? (
            alerts.map((alert) => (
              <View key={alert.id} style={styles.alertItem}>
                <View style={styles.alertItemContent}>
                  <Text style={styles.alertItemEmail}>{alert.email}</Text>
                  <Text style={styles.alertItemType}>
                    {alertTypes.find((t) => t.value === alert.alertType)?.label || alert.alertType}
                  </Text>
                </View>
                <Switch
                  value={alert.enabled}
                  onValueChange={(value) => toggleAlert.mutate({ id: alert.id, enabled: value })}
                  trackColor={{ false: Colors.backgroundTertiary, true: Colors.primary + "60" }}
                  thumbColor={alert.enabled ? Colors.primary : Colors.textMuted}
                />
                <Pressable
                  onPress={() => deleteAlert.mutate(alert.id)}
                  style={styles.deleteBtn}
                >
                  <Ionicons name="trash-outline" size={18} color={Colors.danger} />
                </Pressable>
              </View>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="notifications-off-outline" size={40} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No alerts configured</Text>
              <Text style={styles.emptySubtext}>Add email alerts above to get notified</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <View style={styles.aboutCard}>
            <View style={styles.aboutRow}>
              <Ionicons name="information-circle" size={20} color={Colors.primary} />
              <Text style={styles.aboutLabel}>Platform</Text>
              <Text style={styles.aboutValue}>VIER_AI</Text>
            </View>
            <View style={styles.aboutDivider} />
            <View style={styles.aboutRow}>
              <Ionicons name="business" size={20} color={Colors.primary} />
              <Text style={styles.aboutLabel}>Organization</Text>
              <Text style={styles.aboutValue}>Mahila Samaj Kalyan Kendra</Text>
            </View>
            <View style={styles.aboutDivider} />
            <View style={styles.aboutRow}>
              <Ionicons name="hardware-chip" size={20} color={Colors.primary} />
              <Text style={styles.aboutLabel}>AI Engine</Text>
              <Text style={styles.aboutValue}>Gemini AI</Text>
            </View>
            <View style={styles.aboutDivider} />
            <View style={styles.aboutRow}>
              <Ionicons name="server" size={20} color={Colors.primary} />
              <Text style={styles.aboutLabel}>Database</Text>
              <Text style={styles.aboutValue}>Supabase PostgreSQL</Text>
            </View>
          </View>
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
    marginBottom: 20,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  profileIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: Colors.primary + "15",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: Colors.text,
    letterSpacing: 1,
  },
  profileOrg: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginTop: 2,
  },
  versionBadge: {
    backgroundColor: Colors.backgroundTertiary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  versionText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textMuted,
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: Colors.textSecondary,
    marginBottom: 16,
  },
  inputSection: {
    gap: 12,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  emailInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: Colors.text,
  },
  inputLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
    marginTop: 4,
  },
  alertTypeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  alertTypeCard: {
    width: "48%" as any,
    backgroundColor: Colors.card,
    borderRadius: 10,
    padding: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  alertTypeActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + "10",
  },
  alertTypeLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: Colors.textSecondary,
  },
  alertTypeDesc: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
  },
  addButtonText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  alertItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  alertItemContent: {
    flex: 1,
  },
  alertItemEmail: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
    marginBottom: 2,
  },
  alertItemType: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: Colors.textMuted,
  },
  deleteBtn: {
    padding: 8,
    marginLeft: 8,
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
  aboutCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginTop: 8,
  },
  aboutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  aboutLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: Colors.textSecondary,
  },
  aboutValue: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: Colors.text,
  },
  aboutDivider: {
    height: 1,
    backgroundColor: Colors.cardBorder,
    marginVertical: 2,
  },
});
