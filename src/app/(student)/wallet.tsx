import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, InputAccessoryView, Keyboard, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { BlueScene, SceneBody } from '../../component/Scene';
import { ScreenHeader } from '../../component/ScreenHeader';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { parkingController } from '../../controllers/student/parking';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { Penalties } from '../../models/penalties';
import { clip, fieldMax, limitError } from '../../rules/fields';
import PayScreen from '../../screens/pay';
import TransactionsScreen from '../../screens/transactions';
import { api } from '../../services/api';
import { studentTheme as theme } from '../../theme/palette';

function MyFines() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : '';
  const [rows, setRows] = useState<Penalties[]>([]);
  const [status, setStatus] = useState<'unpaid' | 'paid'>('unpaid');

  const loadFines = useCallback(() => {
    if (!studentId) return;
    api.penalties.getByStudent(studentId).then(setRows).catch(() => setRows([]));
  }, [studentId]);

  useEffect(() => {
    const timer = setTimeout(loadFines, 0);
    return () => clearTimeout(timer);
  }, [loadFines]);

  useLiveRefresh(loadFines);

  const shown = rows.filter((item) => item.status === status);

  return (
    <BlueScene>
    <SceneBody>
    <ScrollView style={styles.page} contentContainerStyle={styles.fineContent}>
      <ScreenHeader onBack={() => router.setParams({ section: '' })} title="My penalties" fallback="/wallet" tint={theme.hero} />
      <View style={styles.fineFilters}>
        {(['unpaid', 'paid'] as const).map((value) => (
          <Pressable key={value} style={({ pressed }) => [[styles.fineFilter, status === value && styles.fineFilterOn], pressed ? { opacity: 0.7 } : null]} onPress={() => setStatus(value)}>
            <Text style={[styles.fineFilterText, status === value && styles.fineFilterTextOn]}>{value === 'unpaid' ? 'Unpaid' : 'Paid'}</Text>
          </Pressable>
        ))}
      </View>
      {rows.length === 0 ? <Text style={styles.fineEmpty}>No penalties on this account.</Text> : null}
      {rows.length > 0 && shown.length === 0 ? <Text style={styles.fineEmpty}>{status === 'unpaid' ? 'No unpaid penalties.' : 'No paid penalties.'}</Text> : null}
      {shown.map((item) => (
        <View key={item.id} style={styles.fineRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.finePlate}>{item.plate_number}</Text>
            <Text style={styles.fineMeta}>{item.reason} · {item.status}</Text>
          </View>
          <Text style={styles.fineAmount}>RM {Number(item.amount).toFixed(2)}</Text>
          {item.status === 'paid' ? (
            <Pressable
              hitSlop={8}
              style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}
              onPress={() => {
                Alert.alert('Delete penalty', 'Delete this paid fine?', [
                  { text: 'Back', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                      try {
                        await parkingController.removePaidPenalty(studentId, item.id);
                        showToast('Fine removed.');
                        loadFines();
                      } catch (error: unknown) {
                        showToast(error instanceof Error ? error.message : 'Could not delete the penalty.', 'error');
                      }
                    },
                  },
                ]);
              }}
            >
              <MaterialIcons name="delete-outline" color={theme.danger} size={20} />
            </Pressable>
          ) : null}
        </View>
      ))}
    </ScrollView>
    </SceneBody>
    </BlueScene>
  );
}

const topUpAccessoryId = 'wallet-topup-pad';

function TopUpPage({ onClose }: { onClose: () => void }) {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [amount, setAmount] = useState('20');
  const [cardNumber, setCardNumber] = useState('');
  const [topping, setTopping] = useState(false);

  const submit = async () => {
    if (!studentId || topping) return;
    Keyboard.dismiss();
    const digits = cardNumber.replace(/\s/g, '');
    const problem = limitError('money', amount) || limitError('card', digits);
    if (problem) {
      Alert.alert('Top up', problem);
      return;
    }
    try {
      setTopping(true);
      await parkingController.topUp(studentId, Number(amount), digits);
      showToast(`Added RM ${Number(amount).toFixed(2)}.`);
      onClose();
    } catch (error: unknown) {
      Alert.alert('Top up failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setTopping(false);
    }
  };

  return (
    <BlueScene>
    <SceneBody>
    <ScrollView style={styles.page} contentContainerStyle={styles.fineContent} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <ScreenHeader onBack={onClose} title="Top up" fallback="/wallet" tint={theme.hero} />
      <View style={styles.topCard}>
        <Text style={styles.topLabel}>Adding</Text>
        <Text style={styles.topAmount}>RM {Number(amount || 0).toFixed(2)}</Text>
      </View>
      <View style={styles.amounts}>
        {['20', '50', '100'].map((value) => (
          <Pressable key={value} style={({ pressed }) => [[styles.amountChip, amount === value && styles.amountChipOn], pressed ? { opacity: 0.7 } : null]} onPress={() => setAmount(value)}>
            <Text style={[styles.amountChipText, amount === value && styles.amountChipTextOn]}>RM {value}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput value={amount} onChangeText={(text) => setAmount(clip('money', text))} maxLength={fieldMax('money')} keyboardType="decimal-pad" inputAccessoryViewID={topUpAccessoryId} placeholder="Other amount" placeholderTextColor={theme.muted} style={styles.field} />
      <TextInput value={cardNumber} onChangeText={(text) => setCardNumber(clip('card', text))} maxLength={fieldMax('card')} keyboardType="number-pad" inputAccessoryViewID={topUpAccessoryId} placeholder="Card number" placeholderTextColor={theme.muted} style={styles.field} />
      {Platform.OS === 'ios' ? (
        <InputAccessoryView nativeID={topUpAccessoryId}>
          <View style={styles.accessory}>
            <Pressable onPress={() => Keyboard.dismiss()} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
              <Text style={styles.accessoryText}>Done</Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      ) : null}
      <Pressable style={({ pressed }) => [styles.topButton, pressed ? { opacity: 0.7 } : null]} onPress={submit} disabled={topping}>
        <Text style={styles.topButtonText}>{topping ? 'Adding...' : 'Add to wallet'}</Text>
      </Pressable>
    </ScrollView>
    </SceneBody>
    </BlueScene>
  );
}

export default function WalletScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [balance, setBalance] = useState(0);
  const [activated, setActivated] = useState<boolean | null>(null);
  const [activating, setActivating] = useState(false);
  const [unpaidFine, setUnpaidFine] = useState(false);

  const load = useCallback(async () => {
    if (!studentId) {
      setUnpaidFine(false);
      return;
    }
    const [wallet, fines] = await Promise.all([
      api.wallets.getByStudent(studentId),
      api.penalties.getByStudent(studentId).catch(() => []),
    ]);
    setActivated(Boolean(wallet));
    setBalance(Number(wallet?.balance ?? 0));
    setUnpaidFine(fines.some((row) => row.status !== 'paid'));
  }, [studentId]);

  const activate = () => {
    if (!studentId || activating) return;
    Alert.alert('Activate wallet', 'Create a wallet with RM 0.00?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Activate',
        onPress: async () => {
          try {
            setActivating(true);
            await parkingController.activateWallet(studentId);
            showToast('Wallet ready.');
            await load();
          } catch (error: unknown) {
            Alert.alert('Could not activate the wallet', error instanceof Error ? error.message : 'Please try again.');
          } finally {
            setActivating(false);
          }
        },
      },
    ]);
  };

  useFocusEffect(useCallback(() => {
    load().catch(() => undefined);
  }, [load]));

  useEffect(() => {
    if (section) return;
    void load().catch(() => undefined);
  }, [section, load]);

  useLiveRefresh(load);

  if (activated && section === 'pay') return <PayScreen />;
  if (activated && section === 'topup') return <TopUpPage onClose={() => { router.setParams({ section: '' }); void load(); }} />;
  if (section === 'transactions') return <TransactionsScreen />;
  if (section === 'fines') return <MyFines />;

  return (
    <BlueScene>
      <StatusBar barStyle="dark-content" />
      <SceneBody>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>My Wallet</Text>
        <LinearGradient colors={[theme.hero, theme.heroDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.balanceCard}>
          <View style={styles.balanceHead}>
            <Text style={styles.balanceLabel}>Total Balance</Text>
            <MaterialIcons name="account-balance-wallet" color="#FFFFFF" size={22} />
          </View>
          <Text style={styles.balanceAmount}>{activated ? `RM ${balance.toFixed(2)}` : 'Not activated'}</Text>
          <Text style={styles.balanceHint}>
            {activated ? 'Top up, pay a penalty, or open the transaction list.' : 'Activate the wallet before you can top up or pay.'}
          </Text>
        </LinearGradient>
        {activated === false ? (
          <Pressable style={({ pressed }) => [styles.activate, pressed ? { opacity: 0.7 } : null]} onPress={activate} disabled={activating}>
            <Text style={styles.topButtonText}>{activating ? 'Activating...' : 'Activate wallet'}</Text>
          </Pressable>
        ) : null}
        <View style={styles.shortcuts}>
          {activated ? (
            <>
              <Pressable style={({ pressed }) => [styles.shortcut, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'pay' })}>
                <View style={styles.shortcutIcon}><MaterialIcons name="qr-code" color={theme.hero} size={20} /></View>
                <Text style={styles.shortcutLabel}>Scan to Pay</Text>
              </Pressable>
              <Pressable style={({ pressed }) => [styles.shortcut, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'topup' })}>
                <View style={styles.shortcutIcon}><MaterialIcons name="north" color={theme.hero} size={20} /></View>
                <Text style={styles.shortcutLabel}>Top Up</Text>
              </Pressable>
            </>
          ) : null}
          <Pressable style={({ pressed }) => [styles.shortcut, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'transactions' })}>
            <View style={styles.shortcutIcon}><MaterialIcons name="receipt-long" color={theme.hero} size={20} /></View>
            <Text style={styles.shortcutLabel}>History</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.shortcut, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'fines' })}>
            <View style={styles.shortcutIcon}>
              <MaterialIcons name="warning" color={theme.hero} size={20} />
              {unpaidFine ? <View style={styles.penaltyDot} /> : null}
            </View>
            <Text style={styles.shortcutLabel}>Penalties</Text>
          </Pressable>
        </View>
      </ScrollView>
      </SceneBody>
    </BlueScene>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: 'transparent' },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 150 },
  title: { textAlign: 'center', fontSize: 20, fontWeight: '800', color: theme.ink, marginBottom: 16 },
  balanceCard: { borderRadius: 24, padding: 20 },
  balanceHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  balanceLabel: { color: '#D6E9FF', fontWeight: '600' },
  balanceAmount: { color: '#FFFFFF', fontSize: 36, fontWeight: '800', marginTop: 8 },
  balanceHint: { color: '#D6E9FF', marginTop: 8, fontSize: 13 },
  activate: { marginTop: 16, backgroundColor: theme.hero, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  shortcuts: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 18 },
  shortcut: { alignItems: 'center', width: 72 },
  fineContent: { padding: 20, paddingBottom: 150 },
  fineFilters: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  fineFilter: { flex: 1, backgroundColor: theme.surface, borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: theme.line },
  fineFilterOn: { backgroundColor: theme.hero, borderColor: theme.hero },
  fineFilterText: { color: theme.ink, fontWeight: '700' },
  fineFilterTextOn: { color: '#FFFFFF' },
  fineEmpty: { color: theme.muted },
  fineRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: 16, padding: 14, marginBottom: 8 },
  finePlate: { fontWeight: '800', color: theme.ink },
  fineMeta: { color: theme.muted, fontSize: 12, marginTop: 2 },
  fineAmount: { color: theme.hero, fontWeight: '800' },
  shortcutIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  penaltyDot: { position: 'absolute', top: 8, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: '#DC2626' },
  shortcutLabel: { fontSize: 12, color: theme.ink, fontWeight: '600', textAlign: 'center' },
  topCard: { backgroundColor: theme.soft, borderRadius: 18, padding: 16 },
  topLabel: { color: theme.muted, fontWeight: '600' },
  topAmount: { color: theme.ink, fontSize: 28, fontWeight: '800', marginTop: 4 },
  amounts: { flexDirection: 'row', gap: 8, margin:8 },
  amountChip: { flex: 1, backgroundColor: theme.surface, borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: theme.line },
  amountChipOn: { backgroundColor: theme.hero, borderColor: theme.hero },
  amountChipText: { color: theme.ink, fontWeight: '700' },
  amountChipTextOn: { color: '#FFFFFF' },
  field: { backgroundColor: theme.surface, color: theme.ink, borderRadius: 12, borderWidth: 1, borderColor: theme.line, paddingHorizontal: 12, paddingVertical: 12, margin:8 },
  accessory: { backgroundColor: '#F8FAFC', borderTopWidth: 1, borderTopColor: theme.line, alignItems: 'flex-end', paddingHorizontal: 16, paddingVertical: 10, margin:8 },
  accessoryText: { color: theme.hero, fontWeight: '800', fontSize: 16 },
  topButton: { backgroundColor: theme.hero, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  topButtonText: { color: '#FFFFFF', fontWeight: '800' },
});
