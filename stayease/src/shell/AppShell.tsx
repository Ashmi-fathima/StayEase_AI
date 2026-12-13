
import React from "react";
import { View, StyleSheet } from "react-native";
import type { ReactNode } from "react";

import { adminFeature } from "../features/admin";
import { guestFeature } from "../features/guest";

export const appFeatures = [
  adminFeature,
  guestFeature,
];

export const appShell = {
  name: "StayEase AI",
  features: appFeatures,
};

type Props = {
  children: ReactNode;
};

export function AppShell({ children }: Props) {
  return (
    <View style={styles.root}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
