import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Banner } from '@/components/Banner';
import { Card } from '@/components/Card';
import { breakRuleStatus, formatMinutes, minutesInWords } from '@/lib/time';
import type { BreakRule } from '@/types/api';
import { colors, fontSize, spacing } from '@/theme';

interface BreakRulesCardProps {
  rules: BreakRule[];
  /** Live minutes while clocked in; null when not clocked in (no status is shown). */
  workedMinutes: number | null;
  takenMinutes: number;
}

export function ruleSentence(rule: BreakRule): string {
  return `After ${minutesInWords(rule.min_work_minutes)} of work a ${rule.required_break_minutes} minute break is required.`;
}

export function BreakRulesCard({ rules, workedMinutes, takenMinutes }: BreakRulesCardProps) {
  if (rules.length === 0) return null;
  const sorted = [...rules].sort((a, b) => a.min_work_minutes - b.min_work_minutes);
  const status = workedMinutes === null ? null : breakRuleStatus(sorted, workedMinutes, takenMinutes);

  return (
    <Card title="Break rules">
      {status?.kind === 'warning' ? (
        <Banner
          tone="warning"
          title={status.minutesUntilRule > 0 ? 'Break needed soon' : 'Break required'}
          message={
            status.minutesUntilRule > 0
              ? `In ${formatMinutes(status.minutesUntilRule)} you reach ${minutesInWords(status.rule.min_work_minutes)} of work. Take your ${status.rule.required_break_minutes} minute break, ${status.missingMinutes} min still to take.`
              : `You have worked ${minutesInWords(status.rule.min_work_minutes)} or more. A ${status.rule.required_break_minutes} minute break is required, ${status.missingMinutes} min still to take.`
          }
        />
      ) : null}
      {status?.kind === 'ok' ? (
        <Banner
          tone="success"
          title="Break taken"
          message={`You took ${formatMinutes(status.takenMinutes)} of break, enough for the ${status.rule.required_break_minutes} minute rule.`}
        />
      ) : null}
      <View style={styles.list}>
        {sorted.map((rule) => (
          <View
            key={rule.id ?? `${rule.min_work_minutes}-${rule.required_break_minutes}`}
            style={styles.item}
          >
            <Ionicons name="cafe-outline" size={16} color={colors.textMuted} style={styles.icon} />
            <Text style={styles.text}>{ruleSentence(rule)}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  icon: { marginTop: 2 },
  text: { flex: 1, fontSize: fontSize.sm, color: colors.gray700, lineHeight: 20 },
});
