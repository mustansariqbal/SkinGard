import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export const theme = {
  text: "#122321",
  sub: "#4c605d",
  background: "#f5f7f3",
  card: "#ffffff",
  line: "#d8e3dc",
  teal: "#0a6660",
  muted: "#e2eee8",
  warn: "#843d26",
};
export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.background },
  content: {
    padding: 22,
    paddingBottom: 40,
    gap: 16,
    maxWidth: 660,
    width: "100%",
    alignSelf: "center",
  },
  wordmark: { color: theme.teal, fontSize: 21, fontWeight: "800", letterSpacing: -0.65 },
  title: { color: theme.text, fontSize: 36, fontWeight: "700", letterSpacing: -1.6 },
  heading: { color: theme.text, fontSize: 21, fontWeight: "700", letterSpacing: -0.5 },
  label: {
    color: theme.teal,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  text: { color: theme.sub, fontSize: 15, lineHeight: 22 },
  strong: { color: theme.text, fontWeight: "700", fontSize: 15 },
  card: {
    backgroundColor: theme.card,
    borderColor: theme.line,
    borderWidth: 1,
    padding: 16,
    borderRadius: 16,
    gap: 8,
  },
  input: {
    padding: 13,
    minHeight: 49,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderRadius: 10,
    borderColor: theme.line,
    color: theme.text,
    fontSize: 16,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  spread: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  error: { color: theme.warn, lineHeight: 20 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.line },
});

export function Action({
  title,
  onPress,
  disabled = false,
  quiet = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  quiet?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        minHeight: 48,
        paddingHorizontal: 15,
        borderColor: quiet ? theme.line : theme.teal,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 11,
        backgroundColor: quiet ? theme.card : theme.teal,
        opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
      })}
    >
      <Text style={{ color: quiet ? theme.teal : "#fff", fontWeight: "700", textAlign: "center" }}>
        {title}
      </Text>
    </Pressable>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}
