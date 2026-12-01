import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PurpleScene, SceneBody } from '../../component/Scene';
import { ScreenHeader } from '../../component/ScreenHeader';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { accountController } from '../../controllers/staff/account';
import { broadcastController } from '../../controllers/staff/broadcast';
import { dashboardController } from '../../controllers/staff/dashboard';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { BroadcastAlert } from '../../models/broadcast_alerts';
import { ParkingPasses } from '../../models/parking_passes';
import { ParkingZone } from '../../models/parking_zones';
import { Student } from '../../models/user';
import AuditScreen from '../../screens/audit';
import BroadcastsScreen from '../../screens/broadcasts';
import { api } from '../../services/api';
import { staffTheme as theme } from '../../theme/palette';

function SendBroadcast({ onClose }: { onClose: () => void }) {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const send = async () => {
    if (!staffId) return;
    if (!title.trim() || !message.trim()) {
      showToast('Enter a title and a message.', 'error');
      return;
    }
    try {
      await broadcastController.send(staffId, title.trim(), message.trim());
      showToast('Broadcast sent. Students will see it on Home.');
      setTitle('');
      setMessage('');
      onClose();
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Broadcast failed.', 'error');
    }
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <ScreenHeader onBack={onClose} title="Send a broadcast" subtitle="Students see the title and message on Home." fallback="/dashboard" />
      <TextInput placeholder="Title" placeholderTextColor={theme.muted} value={title} onChangeText={setTitle} style={styles.sheetInput} />
      <TextInput placeholder="Message" placeholderTextColor={theme.muted} value={message} onChangeText={setMessage} multiline style={[styles.sheetInput, styles.sheetMessage]} />
      <Pressable style={({ pressed }) => [styles.sheetButton, pressed ? { opacity: 0.7 } : null]} onPress={send}>
        <Text style={styles.sheetButtonText}>Send to students</Text>
      </Pressable>
    </ScrollView>
  );
}

function RemoveStudent() {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [students, setStudents] = useState<Student[]>([]);
  const [studentToRemove, setStudentToRemove] = useState('');

  const load = useCallback(async () => {
    setStudents(await api.students.getAll());
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => { void load().catch(() => setStudents([])); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const remove = () => {
    if (!studentToRemove) {
      showToast('Choose a student first.', 'error');
      return;
    }
    Alert.alert('Remove student', `Permanently delete account ${studentToRemove}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await accountController.removeStudent(studentToRemove, staffId);
            setStudentToRemove('');
            showToast('The student account has been deleted.');
            await load();
          } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : 'Could not remove the student.', 'error');
          }
        },
      },
    ]);
  };

  const listed = [...students].sort((a, b) => a.student_id.localeCompare(b.student_id));

  return (
    <PurpleScene>
    <SceneBody>
    <ScrollView style={styles.clear} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <ScreenHeader onBack={() => router.setParams({ section: '' })} title="Remove a student" subtitle={listed.length === 1 ? '1 student account' : `${listed.length} student accounts`} fallback="/dashboard" tint={theme.accent} />
      {listed.length === 0 ? <Text style={styles.muted}>No student accounts.</Text> : null}
      {listed.map((student) => {
        const selected = student.student_id === studentToRemove;
        return (
          <Pressable key={student.student_id} style={({ pressed }) => [[styles.studentRow, selected && styles.studentRowOn], pressed ? { opacity: 0.7 } : null]} onPress={() => setStudentToRemove(student.student_id)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.activityTitle}>{student.full_name || 'Student'}</Text>
              <Text style={styles.muted}>{student.student_id}{student.email ? ` · ${student.email}` : ''}</Text>
            </View>
            {selected ? <Ionicons name="checkmark-circle" size={20} color={theme.accent} /> : null}
          </Pressable>
        );
      })}
      <Pressable style={({ pressed }) => [styles.sheetDanger, pressed ? { opacity: 0.7 } : null]} onPress={remove}>
        <Text style={styles.sheetDangerText}>Delete student account</Text>
      </Pressable>
    </ScrollView>
    </SceneBody>
    </PurpleScene>
  );
}

function ParkingLogList() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof dashboardController.currentSessions>>>([]);
  const [note, setNote] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      dashboardController.currentSessions()
        .then(setRows)
        .catch((error: unknown) => setNote(error instanceof Error ? error.message : 'Could not load parking logs.'));
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  return (
    <PurpleScene>
    <SceneBody>
    <ScrollView style={styles.clear} contentContainerStyle={styles.content}>
      <ScreenHeader onBack={() => router.setParams({ section: '' })} title="Parking logs" subtitle="Vehicles parked now" fallback="/dashboard" tint={theme.accent} />
      {note ? <Text style={styles.muted}>{note}</Text> : null}
      {rows.length === 0 && !note ? <Text style={styles.muted}>No one is parked.</Text> : null}
      {rows.map((row) => (
        <View key={row.id} style={styles.activity}>
          <View style={{ flex: 1 }}>
            <Text style={styles.activityTitle}>{row.plate}</Text>
            <Text style={styles.muted}>{row.zone}</Text>
          </View>
          <Text style={styles.time}>{when(row.parkedAt)}</Text>
        </View>
      ))}
    </ScrollView>
    </SceneBody>
    </PurpleScene>
  );
}

function heat(percent: number) {
  if (percent >= 85) return '#F43F5E';
  if (percent >= 70) return '#F59E0B';
  return '#22C55E';
}

function when(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function StaffDashboardScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalCapacity: 0,
    occupiedSlots: 0,
    pendingApprovals: 0,
    occupancyRate: 0,
    activePasses: 0,
  });
  const [recentPasses, setRecentPasses] = useState<ParkingPasses[]>([]);
  const [zones, setZones] = useState<ParkingZone[]>([]);
  const [notices, setNotices] = useState<BroadcastAlert[]>([]);

  const load = useCallback(async () => {
    try {
      const data = await dashboardController.load();
      setStats({
        totalCapacity: data.totalCapacity,
        occupiedSlots: data.occupiedSlots,
        pendingApprovals: data.pendingApprovals,
        occupancyRate: data.occupancyRate,
        activePasses: data.activePasses,
      });
      setRecentPasses(data.recentPasses);
      setZones(data.zones);
      setNotices(data.notices);
    } catch (error: any) {
      showToast(error.message || 'Could not load the dashboard.', 'error');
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

  const occupancyRate = stats.occupancyRate;
  const staff = currentUser?.user_type === 'staff' ? currentUser : null;
  const displayName = (staff?.full_name || staff?.staff_id || 'Staff').split('@')[0];
  const available = Math.max(0, stats.totalCapacity - stats.occupiedSlots);

  if (section === 'audit') return <AuditScreen />;
  if (section === 'logs') return <ParkingLogList />;
  if (section === 'remove') return <RemoveStudent />;
  if (section === 'notices' || section === 'notice' || section === 'compose') return <BroadcastsScreen />;
  if (section === 'broadcast') return <SendBroadcast onClose={() => { router.setParams({ section: '' }); void load(); }} />;

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello}>Hello, {displayName}</Text>
          <Text style={styles.helloSub}>Smart Parking Management</Text>
        </View>
        <Pressable style={({ pressed }) => [styles.iconBtn, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'notices' })}>
          <Ionicons name="notifications-outline" size={20} color={theme.accent} />
          {notices.length > 0 ? <View style={styles.dot} /> : null}
        </Pressable>
        <Pressable style={({ pressed }) => [styles.avatar, pressed ? { opacity: 0.7 } : null]} onPress={() => router.navigate('/profile')}>
          <Text style={styles.avatarText}>{displayName.slice(0, 1).toUpperCase()}</Text>
        </Pressable>
      </View>

      <LinearGradient colors={['#8B5CF6', '#6D28D9']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroLabel}>Total Slots</Text>
          <Text style={styles.heroNumber}>{stats.totalCapacity}</Text>
          <View style={styles.heroStat}>
            <View style={[styles.pip, { backgroundColor: '#4ADE80' }]} />
            <Text style={styles.heroStatText}>Available</Text>
            <Text style={styles.heroStatValue}>{available}</Text>
          </View>
          <View style={styles.heroStat}>
            <View style={[styles.pip, { backgroundColor: '#FB7185' }]} />
            <Text style={styles.heroStatText}>Occupied</Text>
            <Text style={styles.heroStatValue}>{stats.occupiedSlots}</Text>
          </View>
        </View>
        <View style={styles.ring}>
          <Text style={styles.ringValue}>{occupancyRate}%</Text>
          <Text style={styles.ringLabel}>Occupancy</Text>
        </View>
      </LinearGradient>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <Pressable onPress={() => router.navigate('/slot')} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}><Text style={styles.link}>See All</Text></Pressable>
      </View>
      <View style={styles.actions}>
        {[
          { label: 'View\nSlots', icon: 'grid-outline' as const, onPress: () => router.navigate('/slot') },
          { label: 'Manage\nPass', icon: 'checkmark-circle-outline' as const, onPress: () => router.navigate('/approvals') },
          { label: 'Issue\nPenalty', icon: 'warning-outline' as const, onPress: () => router.navigate('/penalty') },
          { label: 'Broadcast', icon: 'megaphone-outline' as const, onPress: () => router.setParams({ section: 'broadcast' }) },
        ].map((item) => (
          <Pressable key={item.label} style={({ pressed }) => [styles.action, pressed ? { opacity: 0.7 } : null]} onPress={item.onPress}>
            <View style={styles.actionIcon}>
              <Ionicons name={item.icon} size={22} color={theme.accent} />
            </View>
            <Text style={styles.actionLabel}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Zone Overview</Text>
        <Pressable onPress={() => router.navigate('/slot')} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}><Text style={styles.link}>See All</Text></Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.zoneRow}>
        {zones.map((zone) => {
          const total = Number(zone.total_slots) || 0;
          const occupied = Number(zone.occupied_slots) || 0;
          const percent = total > 0 ? Math.round((occupied / total) * 100) : 0;
          const closed = zone.status === 'Under Maintenance' || zone.status === 'Closed';
          return (
            <Pressable key={zone.id} style={({ pressed }) => [styles.zoneCard, pressed ? { opacity: 0.7 } : null]} onPress={() => router.navigate({ pathname: '/slot', params: { section: 'zone', id: zone.id } })}>
              <Text style={styles.zoneName} numberOfLines={1}>{zone.zone_name}</Text>
              <Text style={styles.zoneCount}>{occupied}/{total}</Text>
              <Text style={[styles.zonePercent, { color: closed ? '#64748B' : heat(percent) }]}>{closed ? zone.status : `${percent}%`}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Recent Activity</Text>
        <Pressable onPress={() => router.navigate('/approvals')} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}><Text style={styles.link}>See All</Text></Pressable>
      </View>
      {recentPasses.length === 0 ? <Text style={styles.muted}>No recent pass activity yet.</Text> : null}
      {recentPasses.map((pass) => {
        const approved = pass.status === 'Approved & Active';
        return (
          <View key={pass.id} style={styles.activity}>
            <View style={[styles.activityIcon, { backgroundColor: approved ? '#DCFCE7' : '#FEF3C7' }]}>
              <Ionicons name={approved ? 'checkmark-circle' : 'alert-circle'} size={18} color={approved ? '#16A34A' : '#D97706'} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.activityTitle}>{approved ? 'Pass Approved' : pass.status}</Text>
              <Text style={styles.muted}>{pass.pass_type}</Text>
            </View>
            <Text style={styles.time}>{when(pass.created_at)}</Text>
          </View>
        );
      })}

      {[
        { label: 'Parking logs', section: 'logs' },
        { label: 'Audit trail', section: 'audit' },
        { label: 'Remove a student', section: 'remove' },
      ].map((item) => (
        <Pressable key={item.section} style={({ pressed }) => [styles.activity, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: item.section })}>
          <Text style={styles.activityTitle}>{item.label}</Text>
          <Text style={styles.link}>Open</Text>
        </Pressable>
      ))}

      <Pressable style={({ pressed }) => [styles.banner, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'broadcast' })}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>Keep Our Campus{'\n'}Parking Orderly</Text>
          <Text style={styles.bannerSub}>Report congestion to every student.</Text>
        </View>
        <View style={styles.bannerIcon}>
          <Ionicons name="megaphone" size={26} color={theme.accent} />
        </View>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  clear: { flex: 1, backgroundColor: 'transparent' },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 150 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  hello: { fontSize: 24, fontWeight: '800', color: theme.ink },
  helloSub: { color: theme.muted, marginTop: 2, fontSize: 13 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: '#F43F5E' },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  hero: { borderRadius: 28, padding: 20, flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  heroLabel: { color: '#EDE9FE', fontWeight: '600' },
  heroNumber: { color: '#FFFFFF', fontSize: 42, fontWeight: '800', marginVertical: 4 },
  heroStat: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  pip: { width: 8, height: 8, borderRadius: 4 },
  heroStatText: { color: '#EDE9FE', flex: 1 },
  heroStatValue: { color: '#FFFFFF', fontWeight: '800' },
  ring: { width: 96, height: 96, borderRadius: 48, borderWidth: 9, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  ringValue: { color: '#FFFFFF', fontWeight: '800', fontSize: 20 },
  ringLabel: { color: '#EDE9FE', fontSize: 10, marginTop: 2 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 6 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: theme.ink },
  link: { color: theme.accent, fontWeight: '700' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  action: { alignItems: 'center', width: 72 },
  actionIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  actionLabel: { textAlign: 'center', color: theme.ink, fontSize: 11, fontWeight: '700' },
  zoneRow: { gap: 10, paddingBottom: 8 },
  zoneCard: { width: 92, backgroundColor: theme.surface, borderRadius: 18, padding: 12 },
  zoneName: { fontWeight: '800', color: theme.ink, fontSize: 13 },
  zoneCount: { color: theme.ink, fontWeight: '800', marginTop: 10 },
  zonePercent: { fontWeight: '800', marginTop: 2 },
  activity: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: 16, padding: 12, marginBottom: 8 },
  activityIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  activityTitle: { color: theme.ink, fontWeight: '800' },
  muted: { color: theme.muted, fontSize: 12, marginTop: 2 },
  time: { color: theme.muted, fontSize: 12 },
  banner: { marginTop: 12, backgroundColor: '#EDE9FE', borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  bannerTitle: { color: theme.ink, fontWeight: '800', fontSize: 16, lineHeight: 22 },
  bannerSub: { color: theme.muted, marginTop: 4, fontSize: 12 },
  bannerIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: theme.surface, borderRadius: 20, padding: 16, marginTop: 14 },
  input: { backgroundColor: theme.page, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, marginTop: 8, color: theme.ink },
  primary: { backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 16, marginBottom: 18 },
  primaryText: { color: '#FFFFFF', fontWeight: '800' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  danger: { color: '#DC2626', fontWeight: '700' },
  dangerButton: { backgroundColor: '#FEF2F2', borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(46, 16, 101, 0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: theme.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 36 },
  message: { minHeight: 110, textAlignVertical: 'top' },
  secondary: { alignItems: 'center', paddingVertical: 12 },
  sheetInput: { backgroundColor: theme.page, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, color: theme.ink },
  sheetMessage: { minHeight: 120, textAlignVertical: 'top' },
  sheetButton: { backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  sheetButtonText: { color: '#FFFFFF', fontWeight: '800' },
  studentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: 14, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: 'transparent' },
  studentRowOn: { borderColor: theme.accent, backgroundColor: '#F5F3FF' },
  sheetDanger: { backgroundColor: '#FEF2F2', borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  sheetDangerText: { color: '#DC2626', fontWeight: '800' },
});
