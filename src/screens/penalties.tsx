import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TextInput, Pressable, View } from 'react-native';
import { ScreenHeader } from '../component/ScreenHeader';
import { ThemedDatePicker } from '../component/ThemedDatePicker';
import { showToast } from '../component/Toast';
import { penaltyController } from '../controllers/staff/penalty';
import { Penalties } from '../models/penalties';
import { api } from '../services/api';
import { clip, fieldMax, limitError } from '../rules/fields';
import { penaltyReasonParts } from '../rules/penaltyNotice';
import { staffTheme as theme } from '../theme/palette';

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dayKey(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function dateLabel(key: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return 'Filter by date';
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
}

function PenaltyList() {
  const [rows, setRows] = useState<Penalties[]>([]);
  const [filterDate, setFilterDate] = useState('');
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState(() => startOfDay(new Date()));

  const load = useCallback(() => {
    api.penalties.getAll().then(setRows).catch(() => setRows([]));
  }, []);

  useFocusEffect(useCallback(() => {
    load();
  }, [load]));

  useLiveRefresh(load);

  const shown = rows.filter((item) => !filterDate || dayKey(item.issued_at) === filterDate);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenHeader onBack={() => router.setParams({ section: '', id: '' })} title="Penalties" fallback="/penalty" />
      <View style={styles.dateRow}>
        <Pressable style={({ pressed }) => [styles.dateField, pressed ? { opacity: 0.7 } : null]} onPress={() => { setDraft(filterDate ? startOfDay(new Date(`${filterDate}T00:00:00`)) : startOfDay(new Date())); setPicking(true); }}>
          <Ionicons name="calendar-outline" size={18} color={theme.accent} />
          <Text style={styles.dateText}>{filterDate ? dateLabel(filterDate) : 'Filter by date'}</Text>
        </Pressable>
        {filterDate ? (
          <Pressable style={({ pressed }) => [styles.clearDate, pressed ? { opacity: 0.7 } : null]} onPress={() => setFilterDate('')}>
            <Text style={styles.clearDateText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      {rows.length === 0 ? <Text style={styles.meta}>No penalties issued yet.</Text> : null}
      {rows.length > 0 && shown.length === 0 ? <Text style={styles.meta}>No penalties on this date.</Text> : null}
      {[...shown].sort((a, b) => Number(a.status === 'paid') - Number(b.status === 'paid')).map((item) => {
        const unpaid = item.status !== 'paid';
        return (
          <Pressable key={item.id} style={({ pressed }) => [styles.row, unpaid ? styles.rowUnpaid : styles.rowPaid, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'fine', id: item.id })}>
            <View style={[styles.icon, unpaid ? styles.iconUnpaid : styles.iconPaid]}>
              <Ionicons name={unpaid ? 'warning' : 'checkmark'} size={16} color={unpaid ? '#DC2626' : theme.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.plate}>{item.plate_number}</Text>
              <Text style={styles.meta}>{item.reason}</Text>
            </View>
            <View style={styles.side}>
              <View style={[styles.badge, unpaid ? styles.badgeUnpaid : styles.badgePaid]}>
                <Text style={[styles.badgeText, unpaid ? styles.badgeTextUnpaid : styles.badgeTextPaid]}>{unpaid ? 'Unpaid' : 'Paid'}</Text>
              </View>
              <Text style={[styles.amount, unpaid ? styles.amountUnpaid : styles.amountPaid]}>RM {Number(item.amount).toFixed(2)}</Text>
            </View>
          </Pressable>
        );
      })}
      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPicking(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Filter by date</Text>
            <ThemedDatePicker mode="date" value={draft} tint={theme.accent} minimumDate={new Date(2020, 0, 1)} onChange={(date) => setDraft(startOfDay(date))} />
            <Pressable style={({ pressed }) => [styles.applyDate, pressed ? { opacity: 0.7 } : null]} onPress={() => { setFilterDate(dayKey(draft.toISOString())); setPicking(false); }}>
              <Text style={styles.applyDateText}>Show this date</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
        <View style={[styles.card, unpaid ? styles.cardUnpaid : styles.cardPaid]}>
          <View style={[styles.statusPill, unpaid ? styles.statusUnpaid : styles.statusPaid]}>
            <Text style={[styles.statusText, unpaid ? styles.statusTextUnpaid : styles.statusTextPaid]}>{unpaid ? 'Unpaid' : 'Paid'}</Text>
          </View>
          <Text style={styles.label}>Plate</Text>
          <TextInput value={plate} onChangeText={(text) => setPlate(clip('plate', text))} maxLength={fieldMax('plate')} autoCapitalize="characters" editable={unpaid} style={[styles.input, unpaid ? styles.inputOpen : styles.locked]} />
          <Text style={styles.label}>Reason</Text>
          <Pressable style={({ pressed }) => [styles.dropdown, pressed ? { opacity: 0.7 } : null]} onPress={() => showToast('The violation type cannot be changed.', 'info')}>
            <Text style={styles.dropdownText}>{violation || '—'}</Text>
            <Ionicons name="chevron-down" size={18} color={theme.muted} />
          </Pressable>
          <Text style={styles.label}>Remarks</Text>
          <TextInput value={remarks} onChangeText={setRemarks} editable={unpaid} multiline placeholder="Add remarks..." placeholderTextColor={theme.muted} style={[styles.input, styles.reason, unpaid ? styles.inputOpen : styles.locked]} />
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
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  dateField: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.surface, borderRadius: 16, paddingHorizontal: 14, minHeight: 48 },
  dateText: { flex: 1, color: theme.ink, fontWeight: '700' },
  clearDate: { backgroundColor: theme.surface, borderRadius: 16, paddingHorizontal: 14, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  clearDateText: { color: theme.accent, fontWeight: '800' },
  backdrop: { flex: 1, backgroundColor: 'rgba(46, 16, 101, 0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: 28 },
  sheetTitle: { fontSize: 17, fontWeight: '800', color: theme.ink, marginBottom: 8 },
  applyDate: { marginTop: 12, backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  applyDateText: { color: '#FFFFFF', fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, padding: 14, marginBottom: 8 },
  rowUnpaid: { backgroundColor: '#FEF2F2', borderWidth: 1.5, borderColor: '#FECACA', borderLeftWidth: 5, borderLeftColor: '#DC2626' },
  rowPaid: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  iconUnpaid: { backgroundColor: '#FEE2E2' },
  iconPaid: { backgroundColor: '#EDE9FE' },
  plate: { fontWeight: '800', color: theme.ink },
  meta: { color: theme.muted, fontSize: 12, marginTop: 2 },
  side: { alignItems: 'flex-end', gap: 6 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeUnpaid: { backgroundColor: '#DC2626' },
  badgePaid: { backgroundColor: '#EDE9FE' },
  badgeText: { fontSize: 11, fontWeight: '800' },
  badgeTextUnpaid: { color: '#FFFFFF' },
  badgeTextPaid: { color: theme.accentDeep },
  amount: { fontWeight: '800' },
  amountUnpaid: { color: '#DC2626', fontSize: 16 },
  amountPaid: { color: theme.muted },
  card: { borderRadius: 18, padding: 16, gap: 8 },
  cardUnpaid: { backgroundColor: '#FFF7F7', borderWidth: 1.5, borderColor: '#FECACA' },
  cardPaid: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line },
  statusPill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  statusUnpaid: { backgroundColor: '#DC2626' },
  statusPaid: { backgroundColor: '#EDE9FE' },
  statusText: { fontSize: 12, fontWeight: '800' },
  statusTextUnpaid: { color: '#FFFFFF' },
  statusTextPaid: { color: theme.accentDeep },
  label: { fontWeight: '700', color: theme.ink },
  input: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, color: theme.ink },
  inputOpen: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#DC2626' },
  reason: { minHeight: 80, textAlignVertical: 'top' },
  dropdown: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: theme.line, backgroundColor: theme.page, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dropdownText: { flex: 1, color: theme.ink, fontWeight: '700' },
  locked: { color: theme.muted, backgroundColor: theme.page },
  primary: { backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  primaryText: { color: '#FFFFFF', fontWeight: '800' },
  danger: { color: '#DC2626', fontWeight: '700', textAlign: 'center', paddingVertical: 8 },
});
