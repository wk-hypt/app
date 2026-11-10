import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { PendingPassView, staffController } from '../../controllers/staffController';

export default function StaffApprovalsScreen() {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [requests, setRequests] = useState<PendingPassView[]>([]);
  const [loading, setLoading] = useState(true);
  const [plateQuery, setPlateQuery] = useState('');
  const [lookup, setLookup] = useState<PendingPassView[]>([]);
  const [feedback, setFeedback] = useState('');

  const load = useCallback(async () => {
    try {
      setRequests(await staffController.getPendingPasses());
    } catch (error: any) {
      Alert.alert('Could not load applications', error.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = (item: PendingPassView, action: 'Approve' | 'Reject') => {
    Alert.alert(
      action === 'Approve' ? 'Confirm Approval' : 'Confirm Rejection',
      `Are you sure you want to ${action.toLowerCase()} this pass for ${item.studentName}?`,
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
                action === 'Reject' ? feedback || 'Application declined.' : undefined,
              );
              setFeedback('');
              await load();
              Alert.alert('Updated', `Application ${action === 'Approve' ? 'approved' : 'rejected'}.`);
            } catch (error: any) {
              Alert.alert('Update failed', error.message || 'Please try again.');
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#7C3AED" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      <Text style={styles.headerTitle}>Pass Approval Center</Text>
      <Text style={styles.headerSubtitle}>Queue, plate lookup, approve, reject with feedback, or delete</Text>

      <TextInput
        placeholder="Plate lookup (e.g. VAB 1234)"
        value={plateQuery}
        onChangeText={setPlateQuery}
        autoCapitalize="characters"
        style={styles.search}
      />
      <TouchableOpacity
        style={styles.searchBtn}
        onPress={async () => {
          try {
            setLookup(await staffController.lookupByPlate(plateQuery));
          } catch (error: any) {
            Alert.alert('Lookup failed', error.message || 'Please try again.');
          }
        }}
      >
        <Text style={styles.searchBtnText}>Look up plate</Text>
      </TouchableOpacity>
      {lookup.map((item) => (
        <Text key={`look-${item.pass.id}`} style={{ color: '#334155', marginBottom: 8 }}>
          {item.studentName} • {item.plateNumber} • {item.pass.status}
        </Text>
      ))}
      <TextInput
        placeholder="Rejection feedback (optional)"
        value={feedback}
        onChangeText={setFeedback}
        style={styles.search}
      />

      {requests.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="checkmark-done-circle" size={48} color="#10B981" />
          <Text style={styles.emptyText}>No pending applications.</Text>
        </View>
      ) : (
        requests.map((item) => (
          <View key={item.pass.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.studentName}>{item.studentName}</Text>
                <Text style={styles.studentId}>ID: {item.studentId}</Text>
              </View>
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingText}>Pending</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Plate Number:</Text>
              <Text style={styles.infoValue}>{item.plateNumber}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Pass Type:</Text>
              <Text style={styles.infoValue}>{item.pass.pass_type}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Valid Period:</Text>
              <Text style={styles.infoValue}>{item.pass.valid_from?.slice(0, 10)} – {item.pass.valid_until?.slice(0, 10)}</Text>
            </View>
            {item.roadTaxUrl ? (
              <Image source={{ uri: item.roadTaxUrl }} style={{ width: '100%', height: 140, borderRadius: 10, marginTop: 8 }} />
            ) : (
              <Text style={{ color: '#94A3B8', marginTop: 8 }}>No road tax photo uploaded.</Text>
            )}

            <View style={styles.actionRow}>
              <TouchableOpacity style={[styles.btn, styles.rejectBtn]} onPress={() => handleAction(item, 'Reject')}>
                <Ionicons name="close" size={16} color="#DC2626" />
                <Text style={styles.rejectText}>Reject</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.btn, styles.approveBtn]} onPress={() => handleAction(item, 'Approve')}>
                <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                <Text style={styles.approveText}>Approve</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.rejectBtn]}
                onPress={() => {
                  Alert.alert('Delete application', 'Permanently remove this pass request?', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: async () => {
                        await staffController.deletePass(item.pass.id);
                        load();
                      },
                    },
                  ]);
                }}
              >
                <Text style={styles.rejectText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F5FB' },
  contentContainer: { padding: 20, paddingBottom: 100 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1E293B' },
  headerSubtitle: { fontSize: 14, color: '#64748B', marginTop: 2, marginBottom: 20 },
  emptyBox: { alignItems: 'center', paddingVertical: 50, gap: 10 },
  emptyText: { color: '#64748B', fontSize: 15, fontWeight: '600' },
  card: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  studentName: { fontSize: 16, fontWeight: '700', color: '#1E293B' },
  studentId: { fontSize: 13, color: '#64748B' },
  pendingBadge: { backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  pendingText: { color: '#D97706', fontSize: 12, fontWeight: '700' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  infoLabel: { fontSize: 13, color: '#64748B' },
  infoValue: { fontSize: 13, fontWeight: '600', color: '#1E293B' },
  actionRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  rejectBtn: { backgroundColor: '#FEE2E2' },
  rejectText: { color: '#DC2626', fontWeight: '700', fontSize: 13 },
  approveBtn: { backgroundColor: '#7C3AED' },
  approveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  search: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  searchBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 16,
  },
  searchBtnText: { color: '#FFFFFF', fontWeight: '700' },
});
