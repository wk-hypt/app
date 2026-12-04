import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, Pressable, View } from 'react-native';
import { ScreenHeader } from '../component/ScreenHeader';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { penaltyController } from '../controllers/staff/penalty';
import { Penalties } from '../models/penalties';
import { api } from '../services/api';
import { clip, fieldMax, limitError } from '../rules/fields';
import { penaltyReasonParts } from '../rules/penaltyNotice';
import { staffTheme as theme } from '../theme/palette';

function PenaltyList() {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [rows, setRows] = useState<Penalties[]>([]);

  const load = useCallback(() => {
    if (!staffId) return;
    api.penalties.getByStaff(staffId).then(setRows).catch(() => setRows([]));
  }, [staffId]);

  useFocusEffect(useCallback(() => {
    load();
  }, [load]));

  useLiveRefresh(load);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenHeader onBack={() => router.setParams({ section: '', id: '' })} title="Penalties" fallback="/penalty" />
      {rows.length === 0 ? <Text style={styles.meta}>No penalties issued yet.</Text> : null}
      {rows.map((item) => (
        <Pressable key={item.id} style={({ pressed }) => [styles.row, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'fine', id: item.id })}>
          <View style={styles.icon}><Ionicons name="car" size={16} color={theme.accent} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.plate}>{item.plate_number}</Text>
            <Text style={styles.meta}>{item.reason} · {item.status}</Text>
          </View>
          <Text style={styles.amount}>RM {Number(item.amount).toFixed(2)}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function PenaltyDetail() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [row, setRow] = useState<Penalties | null>(null);
  const [plate, setPlate] = useState('');
  const [violation, setViolation] = useState('');
  const [remarks, setRemarks] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    const penalty = await api.penalties.getById(id);
    const parts = penaltyReasonParts(penalty.reason);
    setRow(penalty);
    setPlate(penalty.plate_number);
    setViolation(parts.violation);
    setRemarks(parts.remarks);
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => { void load().catch(() => showToast('Could not load this penalty.', 'error')); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const save = async () => {
    if (!id) return;
    const problem = limitError('plate', plate);
    if (problem) {
      showToast(problem, 'error');
      return;
    }
    try {
      await penaltyController.updateUnpaid(id, plate, remarks);
      showToast('Saved.');
      await load();
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Could not update the penalty.', 'error');
    }
  };

  const remove = () => {
    if (!id) return;
    Alert.alert('Remove penalty', 'Delete this fine?', [
      { text: 'Back', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await penaltyController.removeUnpaid(id);
            showToast('Penalty removed.');
            router.setParams({ section: 'list', id: '' });
          } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : 'Could not remove the penalty.', 'error');
          }
        },
      },
    ]);
  };

  const unpaid = row?.status !== 'paid';

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <ScreenHeader onBack={() => router.setParams({ section: 'list', id: '' })} title="Penalty" subtitle={row ? `RM ${Number(row.amount).toFixed(2)} · ${row.status}` : ''} fallback="/penalty" />
      {row ? (
        <View style={styles.card}>
          <Text style={styles.label}>Plate</Text>
          <TextInput value={plate} onChangeText={(text) => setPlate(clip('plate', text))} maxLength={fieldMax('plate')} autoCapitalize="characters" editable={unpaid} style={styles.input} />
          <Text style={styles.label}>Reason</Text>
          <TextInput value={violation} editable={false} multiline style={[styles.input, styles.reason, styles.locked]} />
          <Text style={styles.label}>Remarks</Text>
          <TextInput value={remarks} onChangeText={setRemarks} editable={unpaid} multiline placeholder="Add remarks..." placeholderTextColor={theme.muted} style={[styles.input, styles.reason]} />
          {unpaid ? (
            <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={save}><Text style={styles.primaryText}>Save</Text></Pressable>
          ) : <Text style={styles.meta}>Paid. Details are locked.</Text>}
          <Pressable onPress={remove} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}><Text style={styles.danger}>{unpaid ? 'Remove unpaid penalty' : 'Delete paid penalty'}</Text></Pressable>
        </View>
      ) : <Text style={styles.meta}>This penalty is no longer listed.</Text>}
    </ScrollView>
  );
}

export default function PenaltiesScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  if (section === 'fine') return <PenaltyDetail />;
  return <PenaltyList />;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 150 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: 16, padding: 14, marginBottom: 8 },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center' },
  plate: { fontWeight: '800', color: theme.ink },
  meta: { color: theme.muted, fontSize: 12, marginTop: 2 },
  amount: { color: theme.accent, fontWeight: '800' },
  card: { backgroundColor: theme.surface, borderRadius: 18, padding: 16, gap: 8 },
  label: { fontWeight: '700', color: theme.ink },
  input: { backgroundColor: theme.page, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, color: theme.ink },
  reason: { minHeight: 80, textAlignVertical: 'top' },
  locked: { color: theme.muted },
  primary: { backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  primaryText: { color: '#FFFFFF', fontWeight: '800' },
  danger: { color: '#DC2626', fontWeight: '700', textAlign: 'center', paddingVertical: 8 },
});
