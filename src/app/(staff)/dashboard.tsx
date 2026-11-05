import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { parkingController } from '../../controllers/parkingController';
import { staffController } from '../../controllers/staffController';
import { Penalties } from '../../types/penalties';
import { Notification } from '../../types/notifications';
import { Pass } from '../../types/parking_passes';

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
  const [recentPasses, setRecentPasses] = useState<Pass[]>([]);
  const [notices, setNotices] = useState<Notification[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [studentToRemove, setStudentToRemove] = useState('');
  const [penaltyPlate, setPenaltyPlate] = useState('');
  const [penalty, setPenalty] = useState<Penalties | null>(null);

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
      setNotices(data.notices);
    } catch (error: any) {
      Alert.alert('Could not load dashboard', error.message || 'Check your parking tables in Supabase.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const occupancyRate = stats.occupancyRate;

  const handleBroadcastAlert = () => {
    Alert.alert('Campus Broadcast', 'Send a parking congestion alert to all students?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          try {
            await staffController.broadcast(
              'Parking congestion alert',
              `Campus occupancy is currently ${occupancyRate}%. Please use alternative zones if possible.`,
            );
            Alert.alert('Sent', 'The alert is now visible on the student home page.');
          } catch (error: any) {
            Alert.alert('Broadcast failed', error.message || 'Please try again.');
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Management Dashboard</Text>
        <Text style={styles.headerSubtitle}>TAR UMT Campus Parking Operations</Text>
      </View>

      {/* Emergency Warning Banner */}
      {occupancyRate > 75 && (
        <View style={styles.warningBanner}>
          <Ionicons name="warning" size={20} color="#B45309" />
          <Text style={styles.warningText}>Warning: Overall campus parking occupancy has reached {occupancyRate}%</Text>
        </View>
      )}

      {/* Core Metrics Grid */}
      <View style={styles.metricsGrid}>
        <View style={[styles.metricCard, { borderLeftColor: '#2563EB' }]}>
          <Text style={styles.metricLabel}>Real-Time Occupancy</Text>
          <Text style={[styles.metricValue, { color: '#2563EB' }]}>{occupancyRate}%</Text>
          <Text style={styles.metricSub}>{stats.occupiedSlots} / {stats.totalCapacity} Slots</Text>
        </View>

        <View style={[styles.metricCard, { borderLeftColor: '#F59E0B' }]}>
          <Text style={styles.metricLabel}>Pending Approvals</Text>
          <Text style={[styles.metricValue, { color: '#F59E0B' }]}>{stats.pendingApprovals}</Text>
          <Text style={styles.metricSub}>Requires attention</Text>
        </View>

        <View style={[styles.metricCard, { borderLeftColor: '#10B981' }]}>
          <Text style={styles.metricLabel}>Active Passes</Text>
          <Text style={[styles.metricValue, { color: '#10B981' }]}>{stats.activePasses}</Text>
          <Text style={styles.metricSub}>{stats.occupiedSlots} occupied now</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Unregistered parking</Text>
      <Text style={styles.headerSubtitle}>Students who park without registering pay RM {parkingController.fees.penalty.toFixed(2)} at the DSA counter. Show this QR. Wallet is not used.</Text>
      <TextInput
        placeholder="Vehicle plate"
        value={penaltyPlate}
        onChangeText={setPenaltyPlate}
        autoCapitalize="characters"
        style={styles.input}
      />
      <TouchableOpacity
        style={[styles.actionBtn, { marginBottom: 12 }]}
        onPress={async () => {
          if (!penaltyPlate.trim() || !staffId) return;
          try {
            const issued = await parkingController.issueUnregisteredPenalty(penaltyPlate, staffId);
            setPenalty(issued);
          } catch (error: any) {
            setPenalty(null);
            Alert.alert('No penalty issued', error.message || 'Please try again.');
          }
        }}
      >
        <Text style={styles.actionBtnText}>Issue penalty and show QR</Text>
      </TouchableOpacity>
      {penalty && (
        <View style={{ alignItems: 'center', marginBottom: 20 }}>
          <Image
            source={{ uri: `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(penalty.qr_code_hash)}` }}
            style={{ width: 180, height: 180, marginBottom: 8 }}
          />
          <Text style={styles.metricSub}>{penalty.plate_number} · RM {Number(penalty.amount).toFixed(2)} · {penalty.status}</Text>
          {penalty.status === 'unpaid' && (
            <TouchableOpacity
              style={[styles.actionBtn, { marginTop: 10 }]}
              onPress={async () => {
                try {
                  const paid = await parkingController.markPenaltyPaid(penalty.id);
                  setPenalty(paid ?? { ...penalty, status: 'paid' });
                  Alert.alert('Paid', 'Counter payment recorded.');
                } catch (error: any) {
                  Alert.alert('Could not mark paid', error.message || 'Please try again.');
                }
              }}
            >
              <Text style={styles.actionBtnText}>Mark paid at counter</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <Text style={styles.sectionTitle}>Deactivate student account</Text>
      <TextInput
        placeholder="Student ID to remove"
        value={studentToRemove}
        onChangeText={setStudentToRemove}
        autoCapitalize="none"
        style={styles.input}
      />
      <TouchableOpacity
        style={[styles.actionBtn, { marginBottom: 20 }]}
        onPress={() => {
          Alert.alert(
            'Remove student',
            `Permanently delete account ${studentToRemove.trim()}? They will no longer be able to log in.`,
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                  try {
                    await staffController.deactivateStudent(studentToRemove);
                    setStudentToRemove('');
                    Alert.alert('Removed', 'The student account has been deleted.');
                  } catch (error: any) {
                    Alert.alert('Could not remove student', error.message || 'Check the student ID.');
                  }
                },
              },
            ],
          );
        }}
      >
        <Text style={styles.actionBtnText}>Delete student account</Text>
      </TouchableOpacity>

      {/* Quick Actions */}
      <Text style={styles.sectionTitle}>Quick Operations</Text>
      <View style={styles.quickActionRow}>
        <TouchableOpacity style={styles.actionBtn} onPress={handleBroadcastAlert}>
          <Ionicons name="megaphone" size={22} color="#2563EB" />
          <Text style={styles.actionBtnText}>Campus Broadcast</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() =>
            Alert.alert(
              'Occupancy snapshot',
              `${stats.occupiedSlots} occupied / ${stats.totalCapacity} total (${occupancyRate}%). ${stats.pendingApprovals} pending passes.`,
            )
          }
        >
          <Ionicons name="download-outline" size={22} color="#10B981" />
          <Text style={styles.actionBtnText}>Occupancy Snapshot</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Broadcasts (Create / Read / Update / Delete)</Text>
      <TextInput placeholder="Title" value={title} onChangeText={setTitle} style={styles.input} />
      <TextInput placeholder="Message" value={message} onChangeText={setMessage} style={[styles.input, { marginBottom: 10 }]} />
      <TouchableOpacity
        style={[styles.actionBtn, { marginBottom: 12 }]}
        onPress={async () => {
          if (!title.trim() || !message.trim()) {
            Alert.alert('Missing details', 'Enter a title and message.');
            return;
          }
          try {
            if (editingId) {
              await staffController.updateBroadcast(editingId, title.trim(), message.trim(), true);
              setEditingId(null);
            } else {
              await staffController.broadcast(title.trim(), message.trim());
            }
            setTitle('');
            setMessage('');
            load();
          } catch (error: any) {
            Alert.alert('Save failed', error.message || 'Please try again.');
          }
        }}
      >
        <Text style={styles.actionBtnText}>{editingId ? 'Update Broadcast' : 'Create Broadcast'}</Text>
      </TouchableOpacity>
      {notices.map((notice) => (
        <View key={notice.id} style={styles.logCard}>
          <Text style={styles.logText}>{notice.title}</Text>
          <Text style={[styles.logText, { color: '#64748B' }]}>{notice.message}</Text>
          <View style={styles.quickActionRow}>
            <TouchableOpacity
              onPress={() => {
                setEditingId(notice.id);
                setTitle(notice.title);
                setMessage(notice.message);
              }}
            >
              <Text style={{ color: '#2563EB', fontWeight: '700' }}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                await staffController.deleteBroadcast(notice.id);
                load();
              }}
            >
              <Text style={{ color: '#DC2626', fontWeight: '700' }}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}

      <Text style={styles.sectionTitle}>Recent Activity Logs</Text>
      <View style={styles.logCard}>
        {recentPasses.length === 0 ? (
          <Text style={styles.logText}>No recent pass activity yet.</Text>
        ) : (
          recentPasses.map((pass, index) => (
            <View key={pass.id}>
              <View style={styles.logItem}>
                <Ionicons
                  name={pass.status === 'Active' ? 'checkmark-circle' : 'alert-circle'}
                  size={16}
                  color={pass.status === 'Active' ? '#10B981' : '#F59E0B'}
                />
                <Text style={styles.logText}>
                  {pass.plate_number} • {pass.pass_type} • {pass.status}
                </Text>
              </View>
              {index < recentPasses.length - 1 ? <View style={styles.logDivider} /> : null}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  contentContainer: { padding: 20, paddingBottom: 100 },
  header: { marginBottom: 20 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1E293B' },
  headerSubtitle: { fontSize: 14, color: '#64748B', marginTop: 2 },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
    gap: 8,
  },
  warningText: { color: '#B45309', fontWeight: '600', fontSize: 13 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  metricCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metricLabel: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  metricValue: { fontSize: 28, fontWeight: '800', marginVertical: 4 },
  metricSub: { fontSize: 11, color: '#94A3B8' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 12 },
  quickActionRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  actionBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  actionBtnText: { fontSize: 13, fontWeight: '600', color: '#1E293B' },
  logCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', gap: 12 },
  logItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logText: { fontSize: 13, color: '#334155' },
  logDivider: { height: 1, backgroundColor: '#F1F5F9' },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
});