import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Modal, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { parkingController } from '../../controllers/parkingController';
import { confirmPaymentBiometric } from '../../services/biometric';
import { Transaction, TransactionType } from '../../models/transactions';
import { api } from '../../services/api';
import { studentTheme as theme } from '../../theme/palette';
import { penaltyNoticeCode } from '../../rules/penaltyNotice';

const TX_LABEL: Record<TransactionType, string> = {
  topup: 'Top Up Wallet',
  pass_fee: 'Pass fee',
  penalty_fine: 'Penalty',
  parking: 'Parking Payment',
};

export default function WalletScreen() {
  const { currentUser } = useAuth();
  const params = useLocalSearchParams<{ scan?: string }>();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [scanning, setScanning] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState('20');
  const [cardNumber, setCardNumber] = useState('');
  const [topping, setTopping] = useState(false);
  const [qrText, setQrText] = useState('');
  const [dueAmount, setDueAmount] = useState<number | null>(null);
  const [dueCount, setDueCount] = useState(0);
  const [dueLabel, setDueLabel] = useState('Amount to pay');
  const [paying, setPaying] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const scanned = useRef(false);

  const load = useCallback(async () => {
    if (!studentId) return;
    const wallet = await api.wallets.getByStudent(studentId);
    setBalance(Number(wallet?.balance ?? 0));
    setTransactions(wallet ? await api.transactions.getByWallet(wallet.id) : []);
  }, [studentId]);

  useFocusEffect(useCallback(() => {
    load().catch((error) => console.log(error));
  }, [load]));

  useEffect(() => {
    if (params.scan !== '1') return;
    const timer = setTimeout(() => {
      scanned.current = false;
      setScanning(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [params.scan]);

  const fillAmount = async (code: string) => {
    if (!studentId || !code.trim()) return;
    try {
      const due = await parkingController.amountForNotice(studentId, code);
      setQrText(code.trim());
      setDueAmount(due.amount);
      setDueCount(due.count);
      setDueLabel(due.label);
    } catch (error: any) {
      setDueAmount(null);
      setDueCount(0);
      setDueLabel('Amount to pay');
      scanned.current = false;
      Alert.alert('Penalty', error.message || 'Please try again.');
    }
  };

  const payQr = async () => {
    if (!studentId || !qrText.trim() || paying || dueAmount == null) return;
    try {
      setPaying(true);
      await confirmPaymentBiometric(studentId);
      const paid = await parkingController.payPenaltyByQr(studentId, qrText);
      setScanning(false);
      setQrText('');
      setDueAmount(null);
      setDueCount(0);
      setDueLabel('Amount to pay');
      await load();
      showToast(`Paid RM ${Number(paid.amount).toFixed(2)} from your wallet.`);
    } catch (error: any) {
      Alert.alert('Payment failed', error.message || 'Please try again.');
    } finally {
      setPaying(false);
    }
  };

  const openScan = () => {
    scanned.current = false;
    setDueAmount(null);
    setDueCount(0);
    setDueLabel('Amount to pay');
    setScanning(true);
  };

  return (
    <View style={styles.page}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>My Wallet</Text>

        <LinearGradient colors={[theme.hero, theme.heroDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.balanceCard}>
          <View style={styles.balanceHead}>
            <Text style={styles.balanceLabel}>Total Balance</Text>
            <MaterialIcons name="account-balance-wallet" color="#FFFFFF" size={22} />
          </View>
          <Text style={styles.balanceAmount}>RM {balance.toFixed(2)}</Text>
          <Text style={styles.balanceHint}>Use the actions below to top up or pay a penalty.</Text>
        </LinearGradient>

        <View style={styles.shortcuts}>
          <TouchableOpacity style={styles.shortcut} onPress={openScan}>
            <View style={styles.shortcutIcon}><MaterialIcons name="qr-code" color={theme.hero} size={20} /></View>
            <Text style={styles.shortcutLabel}>Scan to Pay</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.shortcut} onPress={() => setTopUpOpen(true)}>
            <View style={styles.shortcutIcon}><MaterialIcons name="north" color={theme.hero} size={20} /></View>
            <Text style={styles.shortcutLabel}>Top Up</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Transaction History</Text>
        {transactions.length === 0 ? <Text style={styles.empty}>No transactions yet.</Text> : null}
        {transactions.map((item) => {
          const incoming = item.type === 'topup';
          return (
            <View key={item.id} style={styles.tx}>
              <View style={[styles.txIcon, { backgroundColor: incoming ? '#E8F8EF' : '#FDECEC' }]}>
                <MaterialIcons
                  name={incoming ? 'south-west' : 'north-east'}
                  color={incoming ? theme.success : theme.danger}
                  size={18}
                />
              </View>
              <View style={styles.txBody}>
                <Text style={styles.txTitle}>{TX_LABEL[item.type] || item.type}</Text>
                <Text style={styles.txDate}>{item.id} · {new Date(item.created_at).toLocaleString()}</Text>
              </View>
              <Text style={[styles.txAmount, { color: incoming ? theme.success : theme.danger }]}>
                {incoming ? '+' : '-'}RM {Number(item.amount).toFixed(2)}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={topUpOpen} transparent animationType="slide" onRequestClose={() => setTopUpOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>Top up</Text>
            <Text style={styles.txDate}>The card number is checked and then discarded.</Text>
            <LinearGradient colors={[theme.hero, theme.heroDeep]} style={styles.miniCard}>
              <Text style={styles.balanceLabel}>Adding</Text>
              <Text style={styles.miniAmount}>RM {Number(topUpAmount || 0).toFixed(2)}</Text>
            </LinearGradient>
            <View style={styles.amountRow}>
              {['20', '50', '100'].map((value) => (
                <TouchableOpacity key={value} style={[styles.amountChip, topUpAmount === value && styles.amountChipOn]} onPress={() => setTopUpAmount(value)}>
                  <Text style={[styles.amountChipText, topUpAmount === value && styles.amountChipTextOn]}>RM {value}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput value={topUpAmount} onChangeText={setTopUpAmount} keyboardType="decimal-pad" placeholder="Other amount" placeholderTextColor={theme.muted} style={styles.input} />
            <TextInput value={cardNumber} onChangeText={setCardNumber} keyboardType="number-pad" placeholder="Card number, 13 to 19 digits" placeholderTextColor={theme.muted} style={styles.input} />
            <TouchableOpacity
              style={styles.primary}
              onPress={async () => {
                if (!studentId || topping) return;
                const digits = cardNumber.replace(/\s/g, '');
                if (!/^\d{13,19}$/.test(digits)) {
                  Alert.alert('Card number', 'Enter 13 to 19 digits. Any number is accepted.');
                  return;
                }
                try {
                  setTopping(true);
                  const next = await parkingController.topUp(studentId, Number(topUpAmount), digits);
                  setBalance(next);
                  setTopUpOpen(false);
                  setCardNumber('');
                  await load();
                  showToast(`RM ${Number(topUpAmount).toFixed(2)} added. Card ending ${digits.slice(-4)} was not stored.`);
                } catch (error: unknown) {
                  Alert.alert('Top up failed', error instanceof Error ? error.message : 'Please try again.');
                } finally {
                  setTopping(false);
                }
              }}
            >
              <Text style={styles.primaryText}>{topping ? 'Adding...' : 'Add to wallet'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondary} onPress={() => setTopUpOpen(false)}>
              <Text style={styles.secondaryText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={scanning} animationType="slide" onRequestClose={() => setScanning(false)}>
        <SafeAreaView style={styles.scanPage}>
          <View style={styles.scanHead}>
            <TouchableOpacity onPress={() => setScanning(false)} style={styles.closeChip}>
              <MaterialIcons name="close" color="#FFFFFF" size={18} />
            </TouchableOpacity>
            <Text style={styles.scanTitle}>Scan to pay</Text>
          </View>
          <Text style={styles.scanHint}>Point the camera at the notice QR. Each violation type has its own code, and only that fine fills in.</Text>
          <View style={styles.cameraFrame}>
            {Platform.OS !== 'web' && permission?.granted ? (
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={({ data }) => {
                  if (scanned.current || paying) return;
                  scanned.current = true;
                  void fillAmount(data);
                }}
              />
            ) : (
              <TouchableOpacity style={styles.primary} onPress={requestPermission}>
                <Text style={styles.primaryText}>{Platform.OS === 'web' ? 'Type the code below' : 'Allow camera'}</Text>
              </TouchableOpacity>
            )}
          </View>
          <TextInput
            value={qrText}
            onChangeText={(text) => {
              setQrText(text);
              setDueAmount(null);
            }}
            onEndEditing={() => { if (qrText.trim()) void fillAmount(qrText); }}
            autoCapitalize="characters"
            placeholder={penaltyNoticeCode('double-park')}
            placeholderTextColor="#94A3B8"
            style={styles.scanInput}
          />
          <View style={styles.dueBox}>
            <Text style={styles.dueLabel}>{dueCount > 1 ? `${dueCount} unpaid · ${dueLabel}` : dueLabel}</Text>
            <Text style={styles.dueAmount}>{dueAmount == null ? 'RM —' : `RM ${dueAmount.toFixed(2)}`}</Text>
          </View>
          <TouchableOpacity style={styles.primary} onPress={payQr} disabled={dueAmount == null || paying}>
            <Text style={styles.primaryText}>{paying ? 'Paying...' : 'Pay from wallet'}</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.canvas },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 150 },
  title: { textAlign: 'center', fontSize: 20, fontWeight: '800', color: theme.ink, marginBottom: 16 },
  balanceCard: { borderRadius: 24, padding: 20 },
  balanceHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  balanceLabel: { color: '#D6E9FF', fontWeight: '600' },
  balanceAmount: { color: '#FFFFFF', fontSize: 36, fontWeight: '800', marginTop: 8 },
  balanceHint: { color: '#D6E9FF', marginTop: 8, fontSize: 13 },
  shortcuts: { flexDirection: 'row', justifyContent: 'space-around', marginVertical: 18 },
  shortcut: { alignItems: 'center', width: 90 },
  shortcutIcon: { width: 52, height: 52, borderRadius: 18, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  shortcutLabel: { fontSize: 12, color: theme.ink, fontWeight: '600', textAlign: 'center' },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: theme.ink, marginBottom: 12 },
  empty: { color: theme.muted, marginBottom: 12 },
  tx: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface, borderRadius: 18, padding: 12, marginBottom: 10, gap: 10 },
  txIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  txBody: { flex: 1 },
  txTitle: { fontWeight: '700', color: theme.ink },
  txDate: { color: theme.muted, fontSize: 12, marginTop: 2 },
  txAmount: { fontWeight: '800' },
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: theme.canvas, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 32, gap: 12 },
  sheetHandle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: theme.line },
  modalTitle: { fontSize: 22, fontWeight: '800', color: theme.ink },
  miniCard: { borderRadius: 18, padding: 16 },
  miniAmount: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: 4 },
  scanPage: { flex: 1, backgroundColor: '#0F172A', padding: 20, gap: 12 },
  scanHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  closeChip: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  scanTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  scanHint: { color: '#CBD5E1', fontSize: 13 },
  cameraFrame: { flex: 1, borderRadius: 24, overflow: 'hidden', borderWidth: 2, borderColor: '#38BDF8', minHeight: 280, justifyContent: 'center' },
  camera: { flex: 1, minHeight: 280 },
  scanInput: { backgroundColor: '#1E293B', color: '#FFFFFF', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14 },
  dueBox: { backgroundColor: '#1E293B', borderRadius: 16, padding: 16 },
  dueLabel: { color: '#94A3B8', fontSize: 13, fontWeight: '700' },
  dueAmount: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: 4 },
  amountRow: { flexDirection: 'row', gap: 8 },
  amountChip: { flex: 1, backgroundColor: theme.surface, borderRadius: 12, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: theme.line },
  amountChipOn: { backgroundColor: theme.hero, borderColor: theme.hero },
  amountChipText: { color: theme.ink, fontWeight: '700' },
  amountChipTextOn: { color: '#FFFFFF' },
  input: { backgroundColor: theme.surface, color: theme.ink, borderRadius: 12, borderWidth: 1, borderColor: theme.line, paddingHorizontal: 12, paddingVertical: 12 },
  primary: { backgroundColor: theme.hero, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontWeight: '700' },
  secondary: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  secondaryText: { color: theme.hero, fontWeight: '700' },
});
