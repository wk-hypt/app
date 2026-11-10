import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { staffController } from '../../controllers/staffController';
import { AuditLog } from '../../models/audit_logs';
import { api } from '../../services/api';

export default function StaffProfileScreen() {
  const { signOut, currentUser, updateCurrentUser } = useAuth();
  const staff = currentUser?.user_type === 'staff' ? currentUser : null;
  const [isOnDuty, setIsOnDuty] = useState(true);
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
    api.auditLogs.getAll()
      .then((rows) => {
        setAudits(rows);
        setAuditNote('');
      })
      .catch((error: { message?: string }) => {
        setAudits([]);
        setAuditNote(error.message || 'Audit report is not available yet.');
      });
  }, [staff?.staff_id]);

  const toggleShiftStatus = () => {
    setIsOnDuty(prev => {
      const nextState = !prev;
      Alert.alert("Shift Status", `You are now marked as ${nextState ? 'ON DUTY' : 'OFF DUTY'}.`);
      return nextState;
    });
  };

  const handleSignOut = () => {
    Alert.alert(
      "Sign Out",
      "Are you sure you want to end your administrative session?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Sign Out", style: "destructive", onPress: () => signOut() }
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      
      {/* 1. Admin Credential Card with Gradient */}
      <LinearGradient
        colors={['#7C3AED', '#5B21B6']}
        style={styles.adminCard}
      >
        <View style={styles.adminTopRow}>
          <View style={styles.clearanceBadge}>
            <Ionicons name="shield-checkmark" size={14} color="#10B981" />
            <Text style={styles.clearanceText}>Staff Administrator</Text>
          </View>
          <Text style={styles.idText}>{staff?.staff_id || 'Staff'}</Text>
        </View>

        <View style={styles.adminInfoRow}>
          <View style={styles.avatarBox}>
            <Text style={styles.avatarText}>
              {(staff?.full_name || staff?.staff_id || 'ST').substring(0, 2).toUpperCase()}
            </Text>
          </View>
          <View style={styles.adminDetails}>
            <Text style={styles.adminName}>{staff?.full_name || 'Operations Admin'}</Text>
            <Text style={styles.adminRole}>{staff?.department || 'Campus Parking Staff'}</Text>
            <Text style={styles.deptText}>{staff?.email || staff?.staff_id}</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Profile</Text>
        <View style={styles.toolsCard}>
          <Text style={styles.dutySub}>Staff ID {staff?.staff_id}</Text>
          <TextInput value={fullName} onChangeText={setFullName} placeholder="Full name" style={styles.input} />
          <TextInput value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" keyboardType="email-address" style={styles.input} />
          <TextInput value={department} onChangeText={setDepartment} placeholder="Department" style={styles.input} />
          <TouchableOpacity
            style={styles.saveButton}
            disabled={saving || !staff}
            onPress={async () => {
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
                Alert.alert('Saved', 'Staff profile updated.');
              } catch (error: any) {
                Alert.alert('Update failed', error.message || 'Please try again.');
              } finally {
                setSaving(false);
              }
            }}
          >
            <Text style={styles.saveButtonText}>{saving ? 'Saving...' : 'Save profile'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 2. Operational Duty Control Card */}
      <View style={styles.dutyCard}>
        <View style={styles.dutyLeft}>
          <View style={[styles.dutyIconBox, { backgroundColor: isOnDuty ? '#DCFCE7' : '#F1F5F9' }]}>
            <Ionicons name="briefcase" size={20} color={isOnDuty ? '#16A34A' : '#64748B'} />
          </View>
          <View>
            <Text style={styles.dutyTitle}>Operational Shift Status</Text>
            <Text style={styles.dutySub}>Session status only (not stored in database)</Text>
          </View>
        </View>
        <View style={styles.switchContainer}>
          <Text style={[styles.dutyStatusText, { color: isOnDuty ? '#16A34A' : '#64748B' }]}>
            {isOnDuty ? 'ON DUTY' : 'OFF DUTY'}
          </Text>
          <Switch value={isOnDuty} onValueChange={toggleShiftStatus} trackColor={{ true: '#10B981', false: '#CBD5E1' }} />
        </View>
      </View>

      {/* 3. Daily Shift Activity Metrics */}
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Shift Activity Metrics</Text>
        <View style={styles.metricsGrid}>
          <View style={styles.metricCard}>
            <Text style={styles.metricVal}>{staffMetrics.approvalsToday}</Text>
            <Text style={styles.metricLabel}>Passes Approved</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricVal}>{staffMetrics.overridesCount}</Text>
            <Text style={styles.metricLabel}>Manual Overrides</Text>
          </View>
          <View style={styles.metricCard}>
            <Text style={styles.metricVal}>{staffMetrics.pendingTaskCount}</Text>
            <Text style={styles.metricLabel}>Pending Tasks</Text>
          </View>
        </View>
      </View>

      {/* 4. Administrative Security & Tools */}
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Administrative Tools</Text>
        <View style={styles.toolsCard}>
          <View style={styles.toolRow}>
            <View style={styles.toolIconBox}>
              <Ionicons name="document-text-outline" size={18} color="#7C3AED" />
            </View>
            <Text style={styles.toolText}>{staffMetrics.pendingTaskCount} pending pass applications</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.toolRow}>
            <View style={styles.toolIconBox}>
              <Ionicons name="notifications-outline" size={18} color="#F59E0B" />
            </View>
            <Text style={styles.toolText}>Broadcasts go to student Home announcements</Text>
          </View>
        </View>
      </View>

      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Audit report</Text>
        <View style={styles.toolsCard}>
          {auditNote ? <Text style={styles.dutySub}>{auditNote}</Text> : null}
          {audits.length === 0 && !auditNote ? <Text style={styles.dutySub}>No staff actions recorded yet.</Text> : null}
          {audits.map((entry) => (
            <View key={entry.id} style={styles.auditRow}>
              <Text style={styles.toolText}>{entry.action}</Text>
              <Text style={styles.dutySub}>{entry.target_resource} · {entry.details}</Text>
              <Text style={styles.dutySub}>{entry.timestamp ? new Date(entry.timestamp).toLocaleString() : ''}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 5. Destructive Sign Out Button */}
      <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
        <Ionicons name="log-out-outline" size={18} color="#DC2626" />
        <Text style={styles.signOutText}>End Administrative Session</Text>
      </TouchableOpacity>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F5FB' },
  contentContainer: { padding: 20, paddingBottom: 100 },
  
  // Executive Admin Header Card
  adminCard: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  adminTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  clearanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
  },
  clearanceText: { color: '#34D399', fontSize: 12, fontWeight: '700' },
  idText: { color: '#94A3B8', fontSize: 13, fontWeight: '600' },
  adminInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#7C3AED', fontSize: 22, fontWeight: '800' },
  adminDetails: { flex: 1 },
  adminName: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', marginBottom: 2 },
  adminRole: { fontSize: 13, color: '#E9D5FF', fontWeight: '600' },
  deptText: { fontSize: 11, color: '#94A3B8', marginTop: 2 },

  // Duty Card
  dutyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dutyLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dutyIconBox: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  dutyTitle: { fontSize: 14, fontWeight: '700', color: '#1E293B' },
  dutySub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  switchContainer: { alignItems: 'flex-end', gap: 4 },
  dutyStatusText: { fontSize: 11, fontWeight: '800' },

  // Sections
  sectionContainer: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 12 },
  
  metricsGrid: { flexDirection: 'row', gap: 10 },
  metricCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metricVal: { fontSize: 22, fontWeight: '800', color: '#1E293B', marginBottom: 4 },
  metricLabel: { fontSize: 11, color: '#64748B', textAlign: 'center', fontWeight: '500' },

  toolsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  toolIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  toolText: { flex: 1, fontSize: 14, fontWeight: '600', color: '#1E293B' },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 4 },

  // Sign Out Button
  signOutButton: {
    flexDirection: 'row',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingVertical: 16,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  signOutText: { color: '#DC2626', fontSize: 15, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderColor: '#E7E0F4',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
    color: '#1E293B',
    backgroundColor: '#FFFFFF',
  },
  saveButton: {
    marginTop: 12,
    backgroundColor: '#7C3AED',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveButtonText: { color: '#FFFFFF', fontWeight: '700' },
  auditRow: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
});