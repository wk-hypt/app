import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { ScreenHeader } from '../component/ScreenHeader';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { parkingController } from '../controllers/student/parking';
import { Transaction, TransactionType } from '../models/transactions';
import { api } from '../services/api';
import { studentTheme as theme } from '../theme/palette';

const TX_LABEL: Record<TransactionType, string> = {
  topup: 'Top Up Wallet',
  pass_fee: 'Pass fee',
  penalty_fine: 'Penalty',
  parking: 'Parking Payment',
};

export default function TransactionsScreen() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [rows, setRows] = useState<Transaction[]>([]);
  const [balance, setBalance] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!studentId) return;
    const wallet = await api.wallets.getByStudent(studentId);
    setBalance(wallet ? Number(wallet.balance) : null);
    setRows(wallet ? await api.transactions.getByWallet(wallet.id) : []);
  }, [studentId]);

  useFocusEffect(useCallback(() => {
    load().catch(() => setRows([]));
  }, [load]));

  useLiveRefresh(load);

  const remove = (row: Transaction) => {
    Alert.alert('Delete transaction', 'Remove this record only. The wallet balance stays as it is.', [
      { text: 'Back', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await parkingController.removeTransaction(row.id);
            showToast('Transaction removed. The wallet balance is unchanged.');
            await load();
          } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : 'Could not delete the transaction.', 'error');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenHeader onBack={() => router.setParams({ section: '', id: '' })} title="Transactions" subtitle={balance == null ? 'Top-ups and payments on this wallet' : `Wallet RM ${balance.toFixed(2)}`} fallback="/wallet" tint={theme.hero} />
      {rows.length === 0 ? <Text style={styles.empty}>No transactions yet.</Text> : null}
      {rows.map((item) => {
        const incoming = item.type === 'topup';
        return (
          <View key={item.id} style={styles.tx}>
            <View style={[styles.icon, { backgroundColor: incoming ? '#E8F8EF' : '#FDECEC' }]}>
              <MaterialIcons name={incoming ? 'south-west' : 'north-east'} color={incoming ? theme.success : theme.danger} size={18} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{TX_LABEL[item.type] || item.type}</Text>
              <Text style={styles.date}>{item.id} · {new Date(item.created_at).toLocaleString()}</Text>
            </View>
            <Text style={[styles.amount, { color: incoming ? theme.success : theme.danger }]}>
              {incoming ? '+' : '-'}RM {Number(item.amount).toFixed(2)}
            </Text>
            <Pressable onPress={() => remove(item)} hitSlop={8} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
              <MaterialIcons name="delete-outline" color={theme.danger} size={20} />
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.canvas },
  content: { padding: 20, paddingBottom: 150 },
  empty: { color: theme.muted },
  tx: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface, borderRadius: 18, padding: 12, marginBottom: 10, gap: 10 },
  icon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '700', color: theme.ink },
  date: { color: theme.muted, fontSize: 12, marginTop: 2 },
  amount: { fontWeight: '800' },
});
