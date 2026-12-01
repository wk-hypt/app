import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, Pressable, View } from 'react-native';
import { DbPicker } from '../../component/DbPicker';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { accountController } from '../../controllers/staff/account';
import AuditScreen from '../../screens/audit';
import { TARUMT_DEPARTMENTS, choiceOptions } from '../../rules/choices';
import { clip, emailError, fieldMax, limitError } from '../../rules/fields';
import { staffTheme as theme } from '../../theme/palette';

export default function StaffProfileScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const { signOut, currentUser, updateCurrentUser } = useAuth();
  const staff = currentUser?.user_type === 'staff' ? currentUser : null;
  const [isOnDuty, setIsOnDuty] = useState(true);
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(staff?.full_name || '');
  const [email, setEmail] = useState(staff?.email || '');
  const [department, setDepartment] = useState(staff?.department || '');
  const [saving, setSaving] = useState(false);
  const [staffMetrics, setStaffMetrics] = useState({
    approvalsToday: 0,
    overridesCount: 0,
    pendingTaskCount: 0,
  });

  useEffect(() => {
    if (!staff?.staff_id) return;
    accountController.metrics(staff.staff_id).then((data) => {
      setStaffMetrics({
        approvalsToday: data.approvalsToday,
        overridesCount: data.overridesCount,
        pendingTaskCount: data.pendingTaskCount,
      });
    }).catch(() => undefined);
  }, [staff?.staff_id]);

  const toggleShiftStatus = () => {
    setIsOnDuty((prev) => {
      const nextState = !prev;
      showToast(nextState ? 'You are marked on duty.' : 'You are marked off duty.');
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
    const problem = limitError('name', fullName) || emailError(email);
    if (problem || !department.trim()) {
      showToast(problem || 'Choose a department.', 'error');
      return;
    }
    try {
      setSaving(true);
      const updated = await accountController.updateProfile(staff, {
        full_name: fullName.trim(),
        email: email.trim(),
        department: department.trim(),
      });
      updateCurrentUser(updated);
      setEditing(false);
      showToast('Staff profile updated.');
    } catch (error: any) {
      showToast(error.message || 'Could not update the profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const initial = (staff?.full_name || staff?.staff_id || 'S').slice(0, 1).toUpperCase();

  if (section === 'audit') return <AuditScreen />;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={{ width: 36 }} />
        <Pressable style={({ pressed }) => [styles.gear, pressed ? { opacity: 0.7 } : null]} onPress={() => setEditing((open) => !open)}>
          <Ionicons name="settings-outline" size={20} color={theme.accent} />
        </Pressable>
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
        <Pressable style={({ pressed }) => [styles.menuRow, pressed ? { opacity: 0.7 } : null]} onPress={() => setEditing((open) => !open)}>
          <View style={styles.infoIcon}><Ionicons name="create-outline" size={16} color={theme.accent} /></View>
          <Text style={styles.menuText}>Edit Profile</Text>
          <Ionicons name="chevron-forward" size={16} color={theme.muted} />
        </Pressable>
        {editing ? (
          <View style={styles.form}>
            <TextInput value={fullName} onChangeText={(text) => setFullName(clip('name', text))} maxLength={fieldMax('name')} placeholder="Full name" placeholderTextColor={theme.muted} style={styles.input} />
            <TextInput value={email} onChangeText={(text) => setEmail(clip('email', text))} maxLength={fieldMax('email')} placeholder="Email" placeholderTextColor={theme.muted} autoCapitalize="none" keyboardType="email-address" style={styles.input} />
            <DbPicker label="Department" value={department} options={choiceOptions(TARUMT_DEPARTMENTS, department)} onChange={setDepartment} tint={theme.accent} ink={theme.ink} muted={theme.muted} field={theme.page} surface={theme.surface} />
            <Pressable style={({ pressed }) => [styles.save, pressed ? { opacity: 0.7 } : null]} disabled={saving || !staff} onPress={save}>
              <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save profile'}</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={styles.menuRow}>
          <View style={styles.infoIcon}><Ionicons name="briefcase-outline" size={16} color={theme.accent} /></View>
          <Text style={styles.menuText}>{isOnDuty ? 'On duty' : 'Off duty'}</Text>
          <Switch value={isOnDuty} onValueChange={toggleShiftStatus} trackColor={{ true: '#C4B5FD', false: '#E7E0F4' }} thumbColor={isOnDuty ? theme.accent : '#FFFFFF'} />
        </View>
        <Pressable style={({ pressed }) => [styles.menuRow, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'audit' })}>
          <View style={styles.infoIcon}><Ionicons name="document-text-outline" size={16} color={theme.accent} /></View>
          <Text style={styles.menuText}>Audit report</Text>
          <Ionicons name="chevron-forward" size={16} color={theme.muted} />
        </Pressable>
      </View>

      <Pressable style={({ pressed }) => [styles.logout, pressed ? { opacity: 0.7 } : null]} onPress={handleSignOut}>
        <Ionicons name="log-out-outline" size={18} color="#DC2626" />
        <Text style={styles.logoutText}>Log Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 150 },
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
