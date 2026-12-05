import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PurpleScene, SceneBody } from '../../component/Scene';
import { ThemedDatePicker } from '../../component/ThemedDatePicker';
import { showToast } from '../../component/Toast';
import { passController, PendingPassView } from '../../controllers/staff/pass';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import ApprovalScreen from '../../screens/approval';
import { api } from '../../services/api';
import { formatPassDate } from '../../rules/parkingFees';
import { staffTheme as theme } from '../../theme/palette';

const TABS = ['Pending', 'Approved & Active', 'Rejected', 'Cancelled'] as const;
type Tab = (typeof TABS)[number];

function when(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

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

export default function StaffApprovalsScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const [tab, setTab] = useState<Tab>('Pending');
  const [groups, setGroups] = useState<Record<Tab, PendingPassView[]>>({
    Pending: [],
    'Approved & Active': [],
    Rejected: [],
    Cancelled: [],
  });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState(() => startOfDay(new Date()));

  const load = useCallback(async () => {
    try {
      const [pending, approved, rejected, cancelled] = await Promise.all([
        passController.pending(),
        api.parking_passes.getByStatus('Approved & Active').then((rows) => rows.filter((pass) => !pass.hidden_from_staff)),
        api.parking_passes.getByStatus('Rejected').then((rows) => rows.filter((pass) => !pass.hidden_from_staff)),
        api.parking_passes.getByStatus('Cancelled').then((rows) => rows.filter((pass) => !pass.hidden_from_staff)),
      ]);
      setGroups({
        Pending: pending,
        'Approved & Active': await Promise.all(approved.map((pass) => passController.toView(pass))),
        Rejected: await Promise.all(rejected.map((pass) => passController.toView(pass))),
        Cancelled: await Promise.all(cancelled.map((pass) => passController.toView(pass))),
      });
    } catch (error: any) {
      showToast(error.message || 'Could not load applications.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  useLiveRefresh(load);

  const needle = query.trim().toLowerCase();
  const onDate = (item: PendingPassView) => !filterDate || dayKey(item.pass.created_at) === filterDate;
  const matchesSearch = (item: PendingPassView) => {
    if (!needle) return true;
    return [item.studentName, item.studentId, item.plateNumber, item.carModel, item.pass.pass_type].join(' ').toLowerCase().includes(needle);
  };
  const visible = groups[tab].filter((item) => onDate(item) && matchesSearch(item));

  if (section === 'review') return <ApprovalScreen />;

  if (loading) {
    return (
      <PurpleScene>
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      </PurpleScene>
    );
  }

  return (
    <PurpleScene>
    <SceneBody>
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Approvals</Text>
      <View style={styles.tabs}>
        {TABS.map((item) => {
          const on = tab === item;
          const label = item === 'Approved & Active' ? 'Approved' : item;
          return (
            <Pressable key={item} style={({ pressed }) => [[styles.tab, on && styles.tabOn], pressed ? { opacity: 0.7 } : null]} onPress={() => setTab(item)}>
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{label} ({groups[item].filter(onDate).length})</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={theme.muted} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Search by name or plate..." placeholderTextColor={theme.muted} style={styles.searchInput} />
      </View>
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
      {visible.length === 0 ? <Text style={styles.empty}>{filterDate ? 'No applications on this date.' : `No ${tab === 'Approved & Active' ? 'approved' : tab.toLowerCase()} applications.`}</Text> : null}
      {visible.map((item) => (
        <Pressable key={item.pass.id} style={({ pressed }) => [styles.card, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'review', id: item.pass.id })}>
          <View style={styles.cardTop}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{(item.studentName || 'S').slice(0, 1).toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.studentName}</Text>
              <Text style={styles.meta}>{item.carModel || item.pass.pass_type}</Text>
              <Text style={styles.meta}>{item.plateNumber || item.studentId} · {item.pass.pass_type}</Text>
              <Text style={styles.meta}>{formatPassDate(item.pass.valid_from)} – {formatPassDate(item.pass.valid_until)}</Text>
              <Text style={styles.meta}>{when(item.pass.created_at)}</Text>
            </View>
            <View style={styles.badge}><Text style={styles.badgeText}>{tab === 'Approved & Active' ? 'Approved' : tab}</Text></View>
          </View>
          {item.roadTaxUrl ? <Image source={{ uri: item.roadTaxUrl }} style={styles.photo} contentFit="cover" /> : <Text style={styles.meta}>No road tax photo.</Text>}
        </Pressable>
      ))}
    </ScrollView>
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
    </SceneBody>
    </PurpleScene>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: 'transparent' },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  content: { padding: 20, paddingBottom: 150 },
  title: { textAlign: 'center', fontSize: 20, fontWeight: '800', color: theme.ink, marginBottom: 14 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tab: { flex: 1, borderRadius: 16, paddingVertical: 10, alignItems: 'center', backgroundColor: theme.surface },
  tabOn: { backgroundColor: theme.accent },
  tabText: { color: theme.ink, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  tabTextOn: { color: '#FFFFFF' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.surface, borderRadius: 16, paddingHorizontal: 14, marginBottom: 12 },
  searchInput: { flex: 1, paddingVertical: 12, color: theme.ink },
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
  note: { backgroundColor: theme.surface, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 12, color: theme.ink },
  empty: { color: theme.muted, textAlign: 'center', marginTop: 24 },
  card: { backgroundColor: theme.surface, borderRadius: 22, padding: 14, marginBottom: 12 },
  cardTop: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.accent, fontWeight: '800', fontSize: 18 },
  name: { fontWeight: '800', color: theme.ink, fontSize: 16 },
  meta: { color: theme.muted, fontSize: 12, marginTop: 2 },
  badge: { backgroundColor: '#F3E8FF', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { color: theme.accent, fontSize: 11, fontWeight: '800' },
  photo: { width: '100%', height: 110, borderRadius: 12, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  reject: { flex: 1, backgroundColor: '#F3E8FF', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  rejectText: { color: theme.accentDeep, fontWeight: '800' },
  approve: { flex: 1, backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  approveText: { color: '#FFFFFF', fontWeight: '800' },
  delete: { color: theme.muted, fontWeight: '700', textAlign: 'center', marginTop: 8 },
});
