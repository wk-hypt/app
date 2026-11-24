import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { PendingPassView, staffController } from '../../controllers/staffController';
import { api } from '../../services/api';
import { staffTheme as theme } from '../../theme/palette';

const TABS = ['Pending', 'Approved & Active', 'Rejected'] as const;
type Tab = (typeof TABS)[number];

function when(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function StaffApprovalsScreen() {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [tab, setTab] = useState<Tab>('Pending');
  const [groups, setGroups] = useState<Record<Tab, PendingPassView[]>>({
    Pending: [],
    'Approved & Active': [],
    Rejected: [],
  });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    try {
      const [pending, approved, rejected] = await Promise.all([
        staffController.getPendingPasses(),
        api.parking_passes.getByStatus('Approved & Active'),
        api.parking_passes.getByStatus('Rejected'),
      ]);
      setGroups({
        Pending: pending,
        'Approved & Active': await Promise.all(approved.map((pass) => staffController.toPassView(pass))),
        Rejected: await Promise.all(rejected.map((pass) => staffController.toPassView(pass))),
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

  const handleAction = (item: PendingPassView, action: 'Approve' | 'Reject') => {
    if (action === 'Reject' && !feedback.trim()) {
      showToast('Enter a rejection reason before rejecting this pass.', 'error');
      return;
    }
    Alert.alert(
      action === 'Approve' ? 'Confirm Approval' : 'Confirm Rejection',
      `${action} this pass for ${item.studentName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            try {
              await staffController.decidePass(
                item.pass.id,
                action === 'Approve' ? 'Approved & Active' : 'Rejected',
                staffId,
                action === 'Reject' ? feedback.trim() : undefined,
              );
              setFeedback('');
              await load();
              showToast(action === 'Approve' ? 'Pass approved. The student wallet was charged.' : 'Pass rejected. The student was notified.');
            } catch (error: any) {
              showToast(error.message || 'Could not update the application.', 'error');
            }
          },
        },
      ],
    );
  };

  const needle = query.trim().toLowerCase();
  const visible = groups[tab].filter((item) => {
    if (!needle) return true;
    return [item.studentName, item.studentId, item.plateNumber, item.carModel, item.pass.pass_type].join(' ').toLowerCase().includes(needle);
  });

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Approvals</Text>
      <View style={styles.tabs}>
        {TABS.map((item) => {
          const on = tab === item;
          const label = item === 'Approved & Active' ? 'Approved' : item;
          return (
            <TouchableOpacity key={item} style={[styles.tab, on && styles.tabOn]} onPress={() => setTab(item)}>
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{label} ({groups[item].length})</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={theme.muted} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Search by name or plate..." placeholderTextColor={theme.muted} style={styles.searchInput} />
      </View>
      {tab === 'Pending' ? (
        <TextInput value={feedback} onChangeText={setFeedback} placeholder="Rejection reason, required to reject" placeholderTextColor={theme.muted} style={styles.note} />
      ) : null}
      {visible.length === 0 ? <Text style={styles.empty}>No {tab === 'Approved & Active' ? 'approved' : tab.toLowerCase()} applications.</Text> : null}
      {visible.map((item) => (
        <View key={item.pass.id} style={styles.card}>
          <View style={styles.cardTop}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{(item.studentName || 'S').slice(0, 1).toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.studentName}</Text>
              <Text style={styles.meta}>{item.carModel || item.pass.pass_type}</Text>
              <Text style={styles.meta}>{item.plateNumber || item.studentId} · {item.pass.pass_type}</Text>
              <Text style={styles.meta}>{item.pass.valid_from?.slice(0, 10)} – {item.pass.valid_until?.slice(0, 10)}</Text>
              <Text style={styles.meta}>{when(item.pass.created_at)}</Text>
            </View>
            <View style={styles.badge}><Text style={styles.badgeText}>{tab === 'Approved & Active' ? 'Approved' : tab}</Text></View>
          </View>
          {item.roadTaxUrl ? <Image source={{ uri: item.roadTaxUrl }} style={styles.photo} /> : null}
          {tab === 'Pending' ? (
            <View style={styles.actions}>
              <TouchableOpacity style={styles.reject} onPress={() => handleAction(item, 'Reject')}>
                <Text style={styles.rejectText}>Reject</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.approve} onPress={() => handleAction(item, 'Approve')}>
                <Text style={styles.approveText}>Approve</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          <TouchableOpacity
            onPress={() => {
              Alert.alert('Delete application', 'Remove this pass record?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: async () => {
                  try {
                    await staffController.deletePass(item.pass.id);
                    load();
                    showToast('Pass record removed.');
                  } catch (error: unknown) {
                    showToast(error instanceof Error ? error.message : 'Could not delete the application.', 'error');
                  }
                } },
              ]);
            }}
          >
            <Text style={styles.delete}>Delete</Text>
          </TouchableOpacity>
        </View>
      ))}
      {tab === 'Pending' && groups.Pending.length > 0 ? (
        <View style={styles.footer}>
          <Ionicons name="information-circle" size={18} color={theme.accent} />
          <View style={{ flex: 1 }}>
            <Text style={styles.footerTitle}>{groups.Pending.length} pending approval(s)</Text>
            <Text style={styles.meta}>Please review the requests.</Text>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 120 },
  title: { textAlign: 'center', fontSize: 20, fontWeight: '800', color: theme.ink, marginBottom: 14 },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tab: { flex: 1, borderRadius: 16, paddingVertical: 10, alignItems: 'center', backgroundColor: theme.surface },
  tabOn: { backgroundColor: theme.accent },
  tabText: { color: theme.ink, fontSize: 12, fontWeight: '700' },
  tabTextOn: { color: '#FFFFFF' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.surface, borderRadius: 16, paddingHorizontal: 14, marginBottom: 12 },
  searchInput: { flex: 1, paddingVertical: 12, color: theme.ink },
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
  footer: { marginTop: 6, backgroundColor: '#EDE9FE', borderRadius: 16, padding: 14, flexDirection: 'row', gap: 10, alignItems: 'center' },
  footerTitle: { color: theme.ink, fontWeight: '800' },
});
