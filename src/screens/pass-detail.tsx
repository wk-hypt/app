import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { ScreenHeader } from '../component/ScreenHeader';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { passController } from '../controllers/student_page_Controller/passController';
import { ParkingPasses } from '../models/parking_passes';
import { Vehicles } from '../models/vehicles';
import { studentTheme as theme } from '../theme/palette';

export default function PassDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : '';
  const [pass, setPass] = useState<ParkingPasses | null>(null);
  const [plate, setPlate] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!studentId || !id) {
      setLoading(false);
      return;
    }
    const data = await passController.getStudentPasses(studentId);
    const found = data.passes.find((item) => item.id === id) || null;
    const car = data.cars.find((item: Vehicles) => item.id === found?.vehicle_id);
    setPass(found);
    setPlate(car?.plate_number || '—');
    setLoading(false);
  }, [studentId, id]);

  useEffect(() => {
    const timer = setTimeout(() => { void load().catch(() => setLoading(false)); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const canRefund = pass ? passController.canRefundPass(pass) : false;
  const canDelete = pass?.status === 'Approved & Active' || pass?.status === 'Rejected';

  const remove = () => {
    if (!pass) return;
    const charged = pass.status === 'Approved & Active';
    Alert.alert('Delete pass', charged ? 'Delete this approved pass? The fee already taken stays in your wallet history.' : 'Delete this rejected application?', [
      { text: 'Back', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await passController.deleteOwnPass(studentId, pass.id);
            showToast('Pass deleted.');
            router.setParams({ section: '', id: '' });
          } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : 'Could not delete the pass.', 'error');
          }
        },
      },
    ]);
  };

  const cancel = () => {
    if (!pass) return;
    Alert.alert('Cancel pass', canRefund ? 'Cancel this pass and return the fee that was taken from your wallet?' : 'Cancel this application? No fee has been taken yet.', [
      { text: 'Back', style: 'cancel' },
      {
        text: canRefund ? 'Cancel and refund' : 'Cancel pass',
        style: 'destructive',
        onPress: async () => {
          try {
            const refunded = await passController.cancelPass(studentId, pass.id);
            showToast(refunded > 0 ? `Pass cancelled. RM ${refunded.toFixed(2)} was returned to your wallet.` : 'Pass cancelled. No fee had been charged.');
            router.setParams({ section: '', id: '' });
          } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : 'Could not cancel the pass.', 'error');
          }
        },
      },
    ]);
  };

  if (loading) return <View style={styles.loader}><ActivityIndicator color={theme.hero} /></View>;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenHeader onBack={() => router.setParams({ section: '', id: '' })} title="Pass" subtitle={pass?.pass_type || 'Not found'} fallback="/pass" tint={theme.hero} />
      {pass ? (
        <View style={styles.card}>
          <Text style={styles.status}>{pass.status}</Text>
          <Text style={styles.line}>{plate}</Text>
          <Text style={styles.meta}>{pass.valid_from?.slice(0, 10)} – {pass.valid_until?.slice(0, 10)}</Text>
          {pass.status === 'Pending' ? (
            <Pressable style={({ pressed }) => [styles.cancel, pressed ? { opacity: 0.7 } : null]} onPress={cancel}>
              <Text style={styles.cancelText}>Cancel application</Text>
            </Pressable>
          ) : null}
          {canRefund ? (
            <Pressable style={({ pressed }) => [styles.cancel, pressed ? { opacity: 0.7 } : null]} onPress={cancel}>
              <Text style={styles.cancelText}>Cancel and refund</Text>
            </Pressable>
          ) : null}
          {pass.status === 'Approved & Active' && !canRefund ? (
            <Text style={styles.meta}>A refund is available after this pass has been active for 15 days.</Text>
          ) : null}
          {canDelete ? (
            <Pressable style={({ pressed }) => [styles.cancel, pressed ? { opacity: 0.7 } : null]} onPress={remove}>
              <Text style={styles.cancelText}>Delete pass</Text>
            </Pressable>
          ) : null}
        </View>
      ) : <Text style={styles.meta}>This pass is no longer on the account.</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.canvas },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.canvas },
  content: { padding: 20, paddingBottom: 150 },
  card: { backgroundColor: theme.surface, borderRadius: 18, padding: 16, gap: 8 },
  status: { fontWeight: '800', color: theme.ink, fontSize: 18 },
  line: { fontWeight: '700', color: theme.ink },
  meta: { color: theme.muted },
  cancel: { marginTop: 8, backgroundColor: '#FEF2F2', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  cancelText: { color: theme.danger, fontWeight: '800' },
});
