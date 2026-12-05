import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image } from 'expo-image';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PurpleScene, SceneBody } from '../component/Scene';
import { ScreenHeader } from '../component/ScreenHeader';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { passController, PendingPassView } from '../controllers/staff/pass';
import { api } from '../services/api';
import { formatPassDate } from '../rules/parkingFees';
import { staffTheme as theme } from '../theme/palette';

export default function ApprovalScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [item, setItem] = useState<PendingPassView | null>(null);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    const pass = await api.parking_passes.getById(id);
    if (pass.hidden_from_staff) {
      setItem(null);
      setLoading(false);
      return;
    }
    setItem(await passController.toView(pass));
    setLoading(false);
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => { void load().catch(() => setLoading(false)); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const decide = (action: 'Approve' | 'Reject') => {
    if (!item) return;
    if (action === 'Reject' && !feedback.trim()) {
      showToast('Enter a reason.', 'error');
      return;
    }
    Alert.alert(action === 'Approve' ? 'Confirm Approval' : 'Confirm Rejection', action === 'Approve' ? `Approve this pass for ${item.studentName}? Their other pending applications will be rejected.` : `Reject this pass for ${item.studentName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm',
        onPress: async () => {
          try {
            await passController.decide(item.pass.id, action === 'Approve' ? 'Approved & Active' : 'Rejected', staffId, action === 'Reject' ? feedback.trim() : undefined);
            showToast(action === 'Approve' ? 'Approved.' : 'Rejected.');
            await load();
          } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : 'Could not update the application.', 'error');
          }
        },
      },
    ]);
  };

  const remove = () => {
    if (!item) return;
    Alert.alert('Remove from list', 'Remove this pass from the staff list? The student still has it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await passController.remove(item.pass.id);
            showToast('Removed from the staff list.');
            router.setParams({ section: '', id: '' });
          } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : 'Could not delete the application.', 'error');
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <PurpleScene>
        <View style={styles.loader}><ActivityIndicator color={theme.accent} /></View>
      </PurpleScene>
    );
  }

  return (
    <PurpleScene>
    <SceneBody>
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenHeader onBack={() => router.setParams({ section: '', id: '' })} title="Review application" subtitle={item?.studentName || 'Not found'} fallback="/approvals" />
      {item ? (
        <View style={styles.card}>
          <Text style={styles.name}>{item.pass.pass_type}</Text>
          <Text style={styles.meta}>{item.plateNumber || item.studentId} · {item.carModel || 'Vehicle'}</Text>
          <Text style={styles.meta}>{formatPassDate(item.pass.valid_from)} – {formatPassDate(item.pass.valid_until)}</Text>
          <Text style={styles.status}>{item.pass.status}</Text>
          {item.roadTaxUrl ? <Image source={{ uri: item.roadTaxUrl }} style={styles.photo} contentFit="cover" /> : <Text style={styles.meta}>No road tax photo.</Text>}
          {item.pass.status === 'Pending' ? (
            <>
              <TextInput value={feedback} onChangeText={setFeedback} placeholder="Reason" placeholderTextColor={theme.muted} style={styles.note} />
              <View style={styles.actions}>
                <Pressable style={({ pressed }) => [styles.reject, pressed ? { opacity: 0.7 } : null]} onPress={() => decide('Reject')}><Text style={styles.rejectText}>Reject</Text></Pressable>
                <Pressable style={({ pressed }) => [styles.approve, pressed ? { opacity: 0.7 } : null]} onPress={() => decide('Approve')}><Text style={styles.approveText}>Approve</Text></Pressable>
              </View>
            </>
          ) : null}
          {item.pass.status === 'Approved & Active' || item.pass.status === 'Rejected' || item.pass.status === 'Cancelled' ? (
            <Pressable onPress={remove} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}><Text style={styles.delete}>Remove from staff list</Text></Pressable>
          ) : null}
        </View>
      ) : <Text style={styles.meta}>This application is no longer listed.</Text>}
    </ScrollView>
    </SceneBody>
    </PurpleScene>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: 'transparent' },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  content: { padding: 20, paddingBottom: 150 },
  card: { backgroundColor: theme.surface, borderRadius: 22, padding: 16, gap: 8 },
  name: { fontWeight: '800', color: theme.ink, fontSize: 18 },
  meta: { color: theme.muted, fontSize: 13 },
  status: { color: theme.accent, fontWeight: '800' },
  photo: { width: '100%', height: 160, borderRadius: 12 },
  note: { backgroundColor: theme.page, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, color: theme.ink },
  actions: { flexDirection: 'row', gap: 10 },
  reject: { flex: 1, backgroundColor: '#F3E8FF', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  rejectText: { color: theme.accentDeep, fontWeight: '800' },
  approve: { flex: 1, backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  approveText: { color: '#FFFFFF', fontWeight: '800' },
  delete: { color: '#DC2626', fontWeight: '700', textAlign: 'center', marginTop: 4 },
});
