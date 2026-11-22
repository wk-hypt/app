import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Href, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { DbPicker } from '../../component/DbPicker';
import { useAuth } from '../../context/AuthContext';
import { staffController } from '../../controllers/staffController';
import { AuditLog } from '../../models/audit_logs';
import { BroadcastAlert } from '../../models/broadcast_alerts';
import { ParkingPasses } from '../../models/parking_passes';
import { ParkingZone } from '../../models/parking_zones';
import { Student } from '../../models/user';
import { api } from '../../services/api';
import { staffTheme as theme } from '../../theme/palette';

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
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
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
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [studentToRemove, setStudentToRemove] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [sessions, setSessions] = useState<{ id: string; plate: string; zone: string; parkedAt: string }[]>([]);
  const [fromDate, setFromDate] = useState(() => new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [untilDate, setUntilDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [summary, setSummary] = useState({ parking: 0, passFee: 0, penalty: 0, unpaid: 0 });
  const [audits, setAudits] = useState<AuditLog[]>([]);

  const load = useCallback(async () => {
    try {
      const data = await staffController.getDashboard();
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
      setSessions(await staffController.currentSessions());
      setAudits(await api.auditLogs.getAll());
      setStudents(await api.students.getAll());
    } catch (error: any) {
      Alert.alert('Could not load dashboard', error.message || 'Check your parking tables in Supabase.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    const poll = setInterval(() => {
      void load();
    }, 15000);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
    };
  }, [load]);

  const loadSummary = useCallback(async () => {
    try {
      setSummary(await staffController.feeSummary(fromDate, untilDate));
    } catch (error) {
      console.log(error);
    }
  }, [fromDate, untilDate]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadSummary();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadSummary]);

  const occupancyRate = stats.occupancyRate;
  const staff = currentUser?.user_type === 'staff' ? currentUser : null;
  const displayName = (staff?.full_name || staff?.staff_id || 'Staff').split('@')[0];
  const available = Math.max(0, stats.totalCapacity - stats.occupiedSlots);

  const sendBroadcast = async () => {
    if (!staffId) return;
    if (!title.trim() || !message.trim()) {
      Alert.alert('Missing details', 'Enter a title and a message.');
      return;
    }
    try {
      await staffController.broadcast(staffId, title.trim(), message.trim());
      setTitle('');
      setMessage('');
      setBroadcastOpen(false);
      load();
      Alert.alert('Sent', 'Students will see this on Home.');
    } catch (error: unknown) {
      Alert.alert('Broadcast failed', error instanceof Error ? error.message : 'Please try again.');
    }
  };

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
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.push('/notices' as Href)}>
          <Ionicons name="notifications-outline" size={20} color={theme.accent} />
          {notices.length > 0 ? <View style={styles.dot} /> : null}
        </TouchableOpacity>
        <TouchableOpacity style={styles.avatar} onPress={() => router.push('/profile')}>
          <Text style={styles.avatarText}>{displayName.slice(0, 1).toUpperCase()}</Text>
        </TouchableOpacity>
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
        <TouchableOpacity onPress={() => router.push('/slot')}><Text style={styles.link}>See All</Text></TouchableOpacity>
      </View>
      <View style={styles.actions}>
        {[
          { label: 'View\nSlots', icon: 'grid-outline' as const, onPress: () => router.push('/slot') },
          { label: 'Manage\nPass', icon: 'checkmark-circle-outline' as const, onPress: () => router.push('/approvals') },
          { label: 'Issue\nPenalty', icon: 'warning-outline' as const, onPress: () => router.push('/penalty') },
          { label: 'Broadcast', icon: 'megaphone-outline' as const, onPress: () => setBroadcastOpen(true) },
        ].map((item) => (
          <TouchableOpacity key={item.label} style={styles.action} onPress={item.onPress}>
            <View style={styles.actionIcon}>
              <Ionicons name={item.icon} size={22} color={theme.accent} />
            </View>
            <Text style={styles.actionLabel}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Zone Overview</Text>
        <TouchableOpacity onPress={() => router.push('/slot')}><Text style={styles.link}>See All</Text></TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.zoneRow}>
        {zones.map((zone) => {
          const total = Number(zone.total_slots) || 0;
          const occupied = Number(zone.occupied_slots) || 0;
          const percent = total > 0 ? Math.round((occupied / total) * 100) : 0;
          const closed = zone.status === 'Under Maintenance' || zone.status === 'Closed';
          return (
            <TouchableOpacity key={zone.id} style={styles.zoneCard} onPress={() => router.push('/slot')}>
              <Text style={styles.zoneName} numberOfLines={1}>{zone.zone_name}</Text>
              <Text style={styles.zoneCount}>{occupied}/{total}</Text>
              <Text style={[styles.zonePercent, { color: closed ? '#64748B' : heat(percent) }]}>{closed ? zone.status : `${percent}%`}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Recent Activity</Text>
        <TouchableOpacity onPress={() => router.push('/approvals')}><Text style={styles.link}>See All</Text></TouchableOpacity>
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

      <Text style={styles.sectionTitle}>Vehicles on campus</Text>
      {sessions.length === 0 ? <Text style={styles.muted}>No open parking sessions.</Text> : null}
      {sessions.map((session) => (
        <View key={session.id} style={styles.activity}>
          <View style={{ flex: 1 }}>
            <Text style={styles.activityTitle}>{session.plate}</Text>
            <Text style={styles.muted}>{session.zone}</Text>
          </View>
          <Text style={styles.time}>{when(session.parkedAt)}</Text>
        </View>
      ))}

      <Text style={styles.sectionTitle}>Fee summary</Text>
      <TextInput value={fromDate} onChangeText={setFromDate} placeholder="From YYYY-MM-DD" placeholderTextColor={theme.muted} autoCapitalize="none" style={styles.input} />
      <TextInput value={untilDate} onChangeText={setUntilDate} placeholder="Until YYYY-MM-DD" placeholderTextColor={theme.muted} autoCapitalize="none" style={styles.input} />
      <TouchableOpacity style={styles.primary} onPress={() => void loadSummary()}>
        <Text style={styles.primaryText}>Total this range</Text>
      </TouchableOpacity>
      <View style={styles.activity}>
        <Text style={styles.activityTitle}>Parking RM {summary.parking.toFixed(2)}</Text>
      </View>
      <View style={styles.activity}>
        <Text style={styles.activityTitle}>Pass fees RM {summary.passFee.toFixed(2)}</Text>
      </View>
      <View style={styles.activity}>
        <Text style={styles.activityTitle}>Penalties RM {summary.penalty.toFixed(2)}</Text>
      </View>
      <Text style={styles.muted}>Unpaid penalties: {summary.unpaid}</Text>

      <Text style={styles.sectionTitle}>Audit trail</Text>
      {audits.length === 0 ? <Text style={styles.muted}>No staff actions recorded yet.</Text> : null}
      {audits.slice(0, 8).map((entry) => (
        <TouchableOpacity key={entry.id} style={styles.activity} onPress={() => router.push('/audit' as Href)}>
          <View style={{ flex: 1 }}>
            <Text style={styles.activityTitle}>{entry.action}</Text>
            <Text style={styles.muted}>{entry.details}</Text>
          </View>
          <Text style={styles.time}>{when(entry.timestamp)}</Text>
        </TouchableOpacity>
      ))}
      <TouchableOpacity onPress={() => router.push('/audit' as Href)}><Text style={styles.link}>Open the full audit log</Text></TouchableOpacity>

      <TouchableOpacity style={styles.banner} onPress={() => setBroadcastOpen(true)}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>Keep Our Campus{'\n'}Parking Orderly</Text>
          <Text style={styles.bannerSub}>Report congestion to every student.</Text>
        </View>
        <View style={styles.bannerIcon}>
          <Ionicons name="megaphone" size={26} color={theme.accent} />
        </View>
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Remove a student</Text>
        <DbPicker
          label="Student account"
          tint={theme.accent}
          ink={theme.ink}
          muted={theme.muted}
          field={theme.page}
          surface={theme.surface}
          value={studentToRemove}
          options={students.map((student) => ({
            value: student.student_id,
            label: `${student.student_id} · ${student.full_name || 'Student'}`,
          }))}
          onChange={setStudentToRemove}
        />
        <TouchableOpacity
          style={styles.dangerButton}
          onPress={() => {
            Alert.alert('Remove student', `Permanently delete account ${studentToRemove.trim()}?`, [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                  try {
                    await staffController.deactivateStudent(studentToRemove, staffId);
                    setStudentToRemove('');
                    Alert.alert('Removed', 'The student account has been deleted.');
                  } catch (error: any) {
                    Alert.alert('Could not remove student', error.message || 'Check the student ID.');
                  }
                },
              },
            ]);
          }}
        >
          <Text style={styles.danger}>Delete student account</Text>
        </TouchableOpacity>
      </View>
      <Modal visible={broadcastOpen} transparent animationType="slide" onRequestClose={() => setBroadcastOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sectionTitle}>New broadcast</Text>
            <Text style={styles.muted}>Students see the title and message on Home.</Text>
            <TextInput placeholder="Title" placeholderTextColor={theme.muted} value={title} onChangeText={setTitle} style={styles.input} />
            <TextInput placeholder="Message" placeholderTextColor={theme.muted} value={message} onChangeText={setMessage} multiline style={[styles.input, styles.message]} />
            <TouchableOpacity style={styles.primary} onPress={() => void sendBroadcast()}>
              <Text style={styles.primaryText}>Send to students</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondary} onPress={() => setBroadcastOpen(false)}>
              <Text style={styles.link}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 120 },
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
});
