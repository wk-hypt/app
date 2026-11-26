import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ScreenHeader } from '../component/ScreenHeader';
import { AuditLog } from '../models/audit_logs';
import { api } from '../services/api';
import { staffTheme as theme } from '../theme/palette';

const TONE: Record<string, { icon: keyof typeof Ionicons.glyphMap; color: string; wash: string }> = {
  Broadcast: { icon: 'megaphone', color: '#7C3AED', wash: '#F3E8FF' },
  Pass: { icon: 'checkmark-circle', color: '#16A34A', wash: '#DCFCE7' },
  Zone: { icon: 'grid', color: '#2563EB', wash: '#DBEAFE' },
  Penalty: { icon: 'warning', color: '#E11D48', wash: '#FFE4E6' },
  Event: { icon: 'calendar', color: '#D97706', wash: '#FEF3C7' },
  Student: { icon: 'person', color: '#0F766E', wash: '#CCFBF1' },
  Staff: { icon: 'id-card', color: '#7C3AED', wash: '#EDE9FE' },
};

function toneFor(action: string) {
  const key = Object.keys(TONE).find((name) => action.startsWith(name));
  return TONE[key || 'Staff'];
}

export default function StaffAuditScreen() {
  const [audits, setAudits] = useState<AuditLog[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    const load = () => {
      api.auditLogs.getAll()
        .then((rows) => {
          setAudits(rows);
          setNote('');
        })
        .catch((error: { message?: string }) => {
          setAudits([]);
          setNote(error.message || 'Audit report is not available yet.');
        });
    };
    load();
    const poll = setInterval(load, 15000);
    return () => clearInterval(poll);
  }, []);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenHeader onBack={() => router.setParams({ section: '', id: '' })} title="Audit log" subtitle="Refreshes while this page is open" fallback="/profile" />
      <LinearGradient colors={['#8B5CF6', '#6D28D9']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Text style={styles.heroLabel}>Recorded actions</Text>
        <Text style={styles.heroValue}>{audits.length}</Text>
        <Text style={styles.heroHint}>Broadcasts, zones, passes, penalties, and profile changes.</Text>
      </LinearGradient>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {audits.length === 0 && !note ? <Text style={styles.note}>No staff actions recorded yet.</Text> : null}
      {audits.map((entry, index) => {
        const tone = toneFor(entry.action);
        return (
          <View key={entry.id} style={styles.card}>
            <View style={styles.rail}>
              <View style={[styles.badge, { backgroundColor: tone.wash }]}>
                <Ionicons name={tone.icon} size={16} color={tone.color} />
              </View>
              {index < audits.length - 1 ? <View style={styles.line} /> : null}
            </View>
            <View style={styles.body}>
              <Text style={styles.action}>{entry.action}</Text>
              <Text style={styles.details}>{entry.details}</Text>
              <Text style={styles.meta}>{entry.target_resource}</Text>
              <Text style={styles.time}>{entry.timestamp ? new Date(entry.timestamp).toLocaleString() : ''}</Text>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 48 },
  hero: { borderRadius: 24, padding: 18, marginBottom: 18 },
  heroLabel: { color: '#EDE9FE', fontWeight: '700' },
  heroValue: { color: '#FFFFFF', fontSize: 40, fontWeight: '800', marginTop: 4 },
  heroHint: { color: '#EDE9FE', marginTop: 6, fontSize: 13 },
  note: { color: theme.muted, marginBottom: 12 },
  card: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', width: 36 },
  badge: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, flex: 1, backgroundColor: '#E7E0F4', marginVertical: 4 },
  body: { flex: 1, backgroundColor: theme.surface, borderRadius: 18, padding: 14, marginBottom: 12 },
  action: { fontWeight: '800', color: theme.ink, fontSize: 16 },
  details: { color: theme.ink, marginTop: 6, lineHeight: 20 },
  meta: { color: theme.muted, marginTop: 8, fontSize: 12 },
  time: { color: theme.accent, marginTop: 4, fontSize: 12, fontWeight: '700' },
});
