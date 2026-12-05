import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { ScreenHeader } from '../component/ScreenHeader';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { passController } from '../controllers/student/pass';
import { ParkingPasses } from '../models/parking_passes';
import { Vehicles } from '../models/vehicles';
import { formatPassDate } from '../rules/parkingFees';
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
    const found = data.passes.find((item) => item.id === id && !item.hidden_from_student) || null;
    const car = data.cars.find((item: Vehicles) => item.id === found?.vehicle_id);
    setPass(found);
    setPlate(car?.plate_number || '—');
    setLoading(false);
  }, [studentId, id]);

  useEffect(() => {
    const timer = setTimeout(() => { void load().catch(() => setLoading(false)); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const refund = pass ? passController.refundForPass(pass) : { days: 0, months: 0, amount: 0 };
  const canRefund = refund.amount > 0;
  const canRemove = pass?.status === 'Cancelled' || pass?.status === 'Rejected';

  const remove = () => {
    if (!pass) return;
    Alert.alert('Delete record', 'Remove this record from your list? Staff can still see it.', [
      { text: 'Back', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await passController.deleteOwnPass(studentId, pass.id);
            showToast('Removed from your list.');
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
    const holding = pass.status === 'Approved & Active';
    const yearly = pass.pass_type === 'Yearly';
    const semester = pass.pass_type === 'Semester';
    const extraDays = refund.days % 30;
    const refundNote = canRefund
      ? yearly
        ? `Cancel this pass? ${refund.months} months are left, so the refund is RM ${refund.amount.toFixed(2)}.`
        : semester && refund.months > 0
          ? `Cancel this pass? ${refund.months} ${refund.months === 1 ? 'month' : 'months'}${extraDays > 0 ? ` and ${extraDays} days` : ''} are left, so the refund is RM ${refund.amount.toFixed(2)}.`
          : `Cancel this pass? ${refund.days} days are left, so the refund is RM ${refund.amount.toFixed(2)}.`
      : holding
        ? yearly
          ? 'Cancel this pass? 1 month or less is left, so there is no refund.'
          : 'Cancel this pass? Fewer than 15 days are left, so there is no refund.'
        : 'Cancel this application?';
    Alert.alert('Cancel pass', refundNote, [
      { text: 'Back', style: 'cancel' },
      {
        text: canRefund ? 'Cancel and refund' : 'Cancel pass',
        style: 'destructive',
        onPress: async () => {
          try {
            const refunded = await passController.cancelPass(studentId, pass.id);
            showToast(refunded > 0 ? `Refunded RM ${refunded.toFixed(2)}.` : 'Cancelled.');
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
          <Text style={styles.meta}>{formatPassDate(pass.valid_from)} – {formatPassDate(pass.valid_until)}</Text>
          {pass.status === 'Pending' ? (
            <Pressable style={({ pressed }) => [styles.cancel, pressed ? { opacity: 0.7 } : null]} onPress={cancel}>
              <Text style={styles.cancelText}>Cancel application</Text>
            </Pressable>
          ) : null}
          {pass.status === 'Approved & Active' ? (
            <Pressable style={({ pressed }) => [styles.cancel, pressed ? { opacity: 0.7 } : null]} onPress={cancel}>
              <Text style={styles.cancelText}>{canRefund ? 'Cancel and refund' : 'Cancel pass'}</Text>
            </Pressable>
          ) : null}
          {pass.status === 'Approved & Active' ? (
            <Text style={styles.meta}>
              {pass.pass_type === 'Yearly'
                ? refund.amount > 0
                  ? `${refund.months} months left. Refund RM ${refund.amount.toFixed(2)}.`
                  : '1 month or less left. No refund.'
                : pass.pass_type === 'Semester' && refund.months > 0
                  ? `${refund.months} ${refund.months === 1 ? 'month' : 'months'}${refund.days % 30 > 0 ? ` and ${refund.days % 30} days` : ''} left. Refund RM ${refund.amount.toFixed(2)}.`
                  : refund.amount === 20
                    ? `${refund.days} days left. Refund RM 20.00.`
                    : refund.amount === 10
                      ? '15 days left. Refund RM 10.00.'
                      : refund.amount === 15
                        ? `${refund.days} days left. Refund RM 15.00.`
                        : 'Fewer than 15 days left. No refund.'}
            </Text>
          ) : null}
          {canRemove ? (
            <Pressable style={({ pressed }) => [styles.cancel, pressed ? { opacity: 0.7 } : null]} onPress={remove}>
              <Text style={styles.cancelText}>Delete record</Text>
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
