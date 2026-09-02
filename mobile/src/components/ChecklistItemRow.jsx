/**
 * ChecklistItemRow.jsx — one checklist question with PASS / FAIL /
 * NOT VERIFIED answer buttons and an optional remark field.
 *
 * "not_verified" never satisfies a required item — submission is blocked
 * until every required item is definitively Pass or Fail.
 */
import React, { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { colors, radius, spacing } from "../theme";
import { CHECK_ANSWER } from "../constants";

const ANSWERS = [
  { key: CHECK_ANSWER.PASS, label: "PASS", color: colors.success, bg: colors.successBg },
  { key: CHECK_ANSWER.FAIL, label: "FAIL", color: colors.danger, bg: colors.dangerBg },
  { key: CHECK_ANSWER.NOT_VERIFIED, label: "NOT VERIFIED", color: colors.textMuted, bg: colors.primaryLight },
];

export default function ChecklistItemRow({ item, onAnswer, index }) {
  const [showRemark, setShowRemark] = useState(false);

  return (
    <View style={styles.item}>
      <View style={styles.headerRow}>
        <Text style={styles.qIndex}>{index + 1}.</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.question}>{item.question}</Text>
          {!item.required ? <Text style={styles.optional}>Optional</Text> : null}
        </View>
      </View>

      <View style={styles.answerRow}>
        {ANSWERS.map((a) => {
          const active = item.status === a.key;
          return (
            <View key={a.key} style={styles.answerWrap}>
              <Text
                onPress={() => {
                  onAnswer(item.id, a.key);
                  setShowRemark(true);
                }}
                style={[
                  styles.answerBtn,
                  { backgroundColor: active ? a.color : a.bg, borderColor: active ? a.color : colors.border },
                ]}
                suppressHighlighting
              >
                <Text style={[styles.answerText, { color: active ? "#fff" : a.color }]}>{a.label}</Text>
              </Text>
            </View>
          );
        })}
      </View>

      {showRemark || item.remarks ? (
        <TextInput
          style={styles.remark}
          value={item.remarks}
          onChangeText={(t) => onAnswer(item.id, item.status, t)}
          placeholder="Remark (optional)"
          placeholderTextColor={colors.textFaint}
          multiline
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  headerRow: { flexDirection: "row" },
  qIndex: { color: colors.textMuted, fontSize: 13, fontWeight: "700", marginRight: 6 },
  question: { color: colors.text, fontSize: 14, lineHeight: 20 },
  optional: { color: colors.textFaint, fontSize: 11.5, marginTop: 2 },
  answerRow: { flexDirection: "row", marginTop: spacing.md, gap: 8 },
  answerWrap: { flex: 1 },
  answerBtn: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingVertical: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  answerText: { fontSize: 11.5, fontWeight: "700", letterSpacing: 0.3 },
  remark: {
    marginTop: spacing.md,
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: colors.text,
    minHeight: 40,
  },
});
