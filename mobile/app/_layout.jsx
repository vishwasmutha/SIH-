/**
 * Root layout — providers + top-level stack.
 *
 * Provider nesting matters:
 *   AppProvider (auth) → SyncProvider (offline engine) → InspectionProvider.
 */
import React, { useEffect } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { AppProvider, useApp } from "../src/state/AppContext";
import { SyncProvider } from "../src/state/SyncContext";
import { InspectionProvider } from "../src/state/InspectionContext";

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { booting } = useApp();

  // Keep the native splash visible until the auth restore completes, then
  // reveal our branded Splash screen (app/index.jsx) which performs routing.
  useEffect(() => {
    if (!booting) SplashScreen.hideAsync().catch(() => {});
  }, [booting]);

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#F2F5F9" } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="inspection" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AppProvider>
      <SyncProvider>
        <InspectionProvider>
          <StatusBar style="light" />
          <RootNavigator />
        </InspectionProvider>
      </SyncProvider>
    </AppProvider>
  );
}
