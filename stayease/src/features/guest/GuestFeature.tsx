
import React from "react";
import {
  View,
  ScrollView,
  StyleSheet,
} from "react-native";

type Props = {
  header: any;
  children: any;
  contentStyle?: any;
};

export function GuestFeature({
  header,
  children,
  contentStyle,
}: Props) {
  return (
    <View style={styles.root}>
      {header}
      <ScrollView contentContainerStyle={contentStyle}>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F6F8F6",
  },
});
