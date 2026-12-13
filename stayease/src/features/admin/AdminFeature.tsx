
import React from "react";
import { View, StyleSheet } from "react-native";

type Props = {
  sidebar: React.ReactNode;
  children: React.ReactNode;
};

export function AdminFeature({ sidebar, children }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.sidebar}>{sidebar}</View>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#F6F8F6",
  },
  sidebar: {
    flexGrow: 0,
    width: 190,
    backgroundColor: "#FFFFFF",
    borderRightWidth: 1,
    borderColor: "#E0E8E1",
  },
  content: {
    flex: 1,
  },
});
