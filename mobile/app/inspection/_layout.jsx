/**
 * Inspection flow stack — Details → Location → Checklist → Evidence →
 * Video → Observations → Review → Success. Native navy headers keep the
 * government look with a reliable back affordance.
 */
import React from "react";
import { Stack, Redirect } from "expo-router";
import { useApp } from "../../src/state/AppContext";
import { colors } from "../../src/theme";

export default function InspectionLayout() {
  const { isAuthenticated, booting } = useApp();

  if (!booting && !isAuthenticated) {
    return <Redirect href="/login" />;
  }

  const header = {
    headerShown: true,
    headerStyle: { backgroundColor: colors.primary },
    headerTintColor: "#fff",
    headerTitleStyle: { fontWeight: "700", fontSize: 16 },
    headerBackTitle: "Back",
  };

  return (
    <Stack screenOptions={header}>
      <Stack.Screen name="[id]" options={{ title: "Inspection Details" }} />
      <Stack.Screen name="[id]/verify-inspector" options={{ title: "Inspector Verification" }} />
      <Stack.Screen name="[id]/location" options={{ title: "Location Verification" }} />
      <Stack.Screen name="[id]/checklist" options={{ title: "Inspection Checklist" }} />
      <Stack.Screen name="[id]/evidence" options={{ title: "Live Evidence" }} />
      <Stack.Screen name="[id]/video" options={{ title: "Video Verification" }} />
      <Stack.Screen name="[id]/observations" options={{ title: "Observations" }} />
      <Stack.Screen name="[id]/review" options={{ title: "Review & Submit" }} />
      <Stack.Screen name="[id]/success" options={{ title: "Submission", headerBackVisible: false, gestureEnabled: false }} />
    </Stack>
  );
}
