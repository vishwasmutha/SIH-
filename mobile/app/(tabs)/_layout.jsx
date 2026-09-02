/**
 * Tab layout — Home / Inspections / Sync / Profile with the custom
 * government-style tab bar. Guards against unauthenticated access.
 */
import React from "react";
import { Tabs, Redirect } from "expo-router";
import { useApp } from "../../src/state/AppContext";
import AppTabBar from "../../src/components/AppTabBar";

export default function TabsLayout() {
  const { isAuthenticated, booting } = useApp();

  if (!booting && !isAuthenticated) {
    return <Redirect href="/login" />;
  }

  return (
    <Tabs
      screenOptions={{ headerShown: false, tabBarHideOnKeyboard: true }}
      tabBar={(props) => <AppTabBar {...props} />}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="inspections" />
      <Tabs.Screen name="sync" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
