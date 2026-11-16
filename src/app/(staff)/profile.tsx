import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { staffController } from '../../controllers/staffController';
import { AuditLog } from '../../models/audit_logs';
import { api } from '../../services/api';
import { staffTheme as theme } from '../../theme/palette';

export default function StaffProfileScreen() {
  const { signOut, currentUser, updateCurrentUser } = useAuth();
  const staff = currentUser?.user_type === 'staff' ? currentUser : null;
  const [isOnDuty, setIsOnDuty] = useState(true);
  const [editing, setEditing] = useState(false);
  const [showAudit, setShowAudit] = useState(false);
  const [fullName, setFullName] = useState(staff?.full_name || '');
  const [email, setEmail] = useState(staff?.email || '');
  const [department, setDepartment] = useState(staff?.department || '');
  const [saving, setSaving] = useState(false);
  const [audits, setAudits] = useState<AuditLog[]>([]);
  const [auditNote, setAuditNote] = useState('');
  const [staffMetrics, setStaffMetrics] = useState({
    approvalsToday: 0,
    overridesCount: 0,
    pendingTaskCount: 0,
  });

  useEffect(() => {
    if (!staff?.staff_id) return;
    staffController.getStaffMetrics(staff.staff_id).then((data) => {
      setStaffMetrics({
        approvalsToday: data.approvalsToday,
        overridesCount: data.overridesCount,
        pendingTaskCount: data.pendingTaskCount,
      });
    }).catch(() => undefined);
    const loadAudits = () => {
      api.auditLogs.getAll()
        .then((rows) => {
          setAudits(rows);
          setAuditNote('');
        })
        .catch((error: { message?: string }) => {
          setAudits([]);
          setAuditNote(error.message || 'Audit report is not available yet.');
        });
    };
    loadAudits();
    const poll = setInterval(loadAudits, 15000);
    return () => clearInterval(poll);
  }, [staff?.staff_id]);

  const toggleShiftStatus = () => {
    setIsOnDuty((prev) => {
      const nextState = !prev;
      Alert.alert('Shift Status', `You are now marked as ${nextState ? 'ON DUTY' : 'OFF DUTY'}.`);
      return nextState;
    });
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to end your administrative session?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  const save = async () => {
    if (!staff) return;
    try {
      setSaving(true);
      const updated = await staffController.updateProfile(staff, {
        full_name: fullName.trim(),
        email: email.trim(),
        department: department.trim(),
      });
      updateCurrentUser(updated);
      const rows = await api.auditLogs.getAll();
      setAudits(rows);
      setEditing(false);
      Alert.alert('Saved', 'Staff profile updated.');
    } catch (error: any) {
      Alert.alert('Update failed', error.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const initial = (staff?.full_name || staff?.staff_id || 'S').slice(0, 1).toUpperCase();

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={{ width: 36 }} />
        <TouchableOpacity style={styles.gear} onPress={() => setEditing((open) => !open)}>
          <Ionicons name="settings-outline" size={20} color={theme.accent} />
        </TouchableOpacity>
      </View>

      <View style={styles.hero}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{initial}</Text></View>
        <Text style={styles.name}>{staff?.full_name || 'Staff'}</Text>
        <Text style={styles.role}>{staff?.department || 'Parking Attendant'}</Text>
        <Text style={styles.staffId}>Staff ID: {staff?.staff_id}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Account Info</Text>
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}><Ionicons name="mail-outline" size={16} color={theme.accent} /></View>
          <Text style={styles.infoText}>{staff?.email || 'No email yet'}</Text>
        </View>
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}><Ionicons name="id-card-outline" size={16} color={theme.accent} /></View>
          <Text style={styles.infoText}>{staff?.staff_id}</Text>
        </View>
      </View>

      <View style={styles.sectionRow}>
        <Text style={styles.cardTitle}>My Activity</Text>
      </View>
      <View style={styles.metrics}>
        {[
          { icon: 'checkmark-done' as const, value: staffMetrics.approvalsToday, label: 'Approvals today' },
          { icon: 'car-sport' as const, value: staffMetrics.overridesCount, label: 'Overrides' },
          { icon: 'warning' as const, value: staffMetrics.pendingTaskCount, label: 'Pending tasks' },
        ].map((item) => (
          <View key={item.label} style={styles.metric}>
            <View style={styles.metricIcon}><Ionicons name={item.icon} size={16} color={theme.accent} /></View>
            <Text style={styles.metricValue}>{item.value}</Text>
            <Text style={styles.metricLabel}>{item.label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <TouchableOpacity style={styles.menuRow} onPress={() => setEditing((open) => !open)}>
          <View style={styles.infoIcon}><Ionicons name="create-outline" size={16} color={theme.accent} /></View>
          <Text style={styles.menuText}>Edit Profile</Text>
          <Ionicons name="chevron-forward" size={16} color={theme.muted} />
        </TouchableOpacity>
        {editing ? (
          <View style={styles.form}>
            <TextInput value={fullName} onChangeText={setFullName} placeholder="Full name" placeholderTextColor={theme.muted} style={styles.input} />
            <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={theme.muted} autoCapitalize="none" keyboardType="email-address" style={styles.input} />
            <TextInput value={department} onChangeText={setDepartment} placeholder="Department" placeholderTextColor={theme.muted} style={styles.input} />
            <TouchableOpacity style={styles.save} disabled={saving || !staff} onPress={save}>
              <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save profile'}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        <View style={styles.menuRow}>
          <View style={styles.infoIcon}><Ionicons name="briefcase-outline" size={16} color={theme.accent} /></View>
          <Text style={styles.menuText}>{isOnDuty ? 'On duty' : 'Off duty'}</Text>
          <Switch value={isOnDuty} onValueChange={toggleShiftStatus} trackColor={{ true: '#C4B5FD', false: '#E7E0F4' }} thumbColor={isOnDuty ? theme.accent : '#FFFFFF'} />
        </View>
        <TouchableOpacity style={styles.menuRow} onPress={() => setShowAudit((open) => !open)}>
          <View style={styles.infoIcon}><Ionicons name="document-text-outline" size={16} color={theme.accent} /></View>
          <Text style={styles.menuText}>Audit report</Text>
          <Ionicons name={showAudit ? 'chevron-up' : 'chevron-forward'} size={16} color={theme.muted} />
        </TouchableOpacity>
        {showAudit ? (
          <View style={styles.form}>
            {auditNote ? <Text style={styles.meta}>{auditNote}</Text> : null}
            {audits.length === 0 && !auditNote ? <Text style={styles.meta}>No staff actions recorded yet.</Text> : null}
            {audits.map((entry) => (
              <View key={entry.id} style={styles.audit}>
                <Text style={styles.menuText}>{entry.action}</Text>
                <Text style={styles.meta}>{entry.target_resource} · {entry.details}</Text>
                <Text style={styles.meta}>{entry.timestamp ? new Date(entry.timestamp).toLocaleString() : ''}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <TouchableOpacity style={styles.logout} onPress={handleSignOut}>
        <Ionicons name="log-out-outline" size={18} color="#DC2626" />
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 120 },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  gear: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center', marginBottom: 18 },
  avatar: { width: 92, height: 92, borderRadius: 46, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  avatarText: { color: '#FFFFFF', fontSize: 34, fontWeight: '800' },
  name: { fontSize: 22, fontWeight: '800', color: theme.ink },
  role: { color: theme.muted, marginTop: 4 },
  staffId: { color: theme.accent, fontWeight: '700', marginTop: 4 },
  card: { backgroundColor: theme.surface, borderRadius: 22, padding: 16, marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: theme.ink, marginBottom: 8 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  infoIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center' },
  infoText: { color: theme.ink, fontWeight: '600', flex: 1 },
  sectionRow: { marginBottom: 8 },
  metrics: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  metric: { flex: 1, backgroundColor: theme.surface, borderRadius: 18, padding: 12, alignItems: 'center' },
  metricIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  metricValue: { fontSize: 18, fontWeight: '800', color: theme.ink },
  metricLabel: { color: theme.muted, fontSize: 11, textAlign: 'center', marginTop: 2 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  menuText: { flex: 1, color: theme.ink, fontWeight: '700' },
  form: { paddingBottom: 8 },
  input: { backgroundColor: theme.page, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, marginTop: 8, color: theme.ink },
  save: { marginTop: 12, backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  saveText: { color: '#FFFFFF', fontWeight: '800' },
  meta: { color: theme.muted, fontSize: 12, marginTop: 2 },
  audit: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: theme.line },
  logout: { marginTop: 4, backgroundColor: '#FEF2F2', borderRadius: 16, paddingVertical: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  logoutText: { color: '#DC2626', fontWeight: '800', fontSize: 16 },
});
