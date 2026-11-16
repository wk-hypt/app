import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Modal, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { parkingController } from '../../controllers/parkingController';
import { Transaction, TransactionType } from '../../models/transactions';
import { api } from '../../services/api';
import { studentTheme as theme } from '../../theme/palette';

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

  const payQr = async (code: string) => {
    if (!studentId || !code.trim() || paying) return;
    try {
      setPaying(true);
      const paid = await parkingController.payPenaltyByQr(studentId, code);
      setScanning(false);
      setQrText('');
      await load();
      Alert.alert('Paid', `RM ${Number(paid?.amount ?? parkingController.fees.penalty).toFixed(2)} was taken from your wallet.`);
    } catch (error: any) {
      Alert.alert('Payment failed', error.message || 'Please try again.');
    } finally {
      setPaying(false);
    }
  };

  const openScan = () => {
    scanned.current = false;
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
          <View style={styles.cardActions}>
            <TouchableOpacity style={styles.whiteButton} onPress={() => setTopUpOpen(true)}>
              <MaterialIcons name="add-circle" color={theme.hero} size={18} />
              <Text style={styles.whiteButtonText}>Top Up</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.ghostButton} onPress={openScan}>
              <MaterialIcons name="qr-code-scanner" color="#FFFFFF" size={18} />
              <Text style={styles.ghostButtonText}>Scan</Text>
            </TouchableOpacity>
          </View>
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

      <Modal visible={topUpOpen} animationType="slide" onRequestClose={() => setTopUpOpen(false)}>
        <SafeAreaView style={styles.scanScreen}>
          <Text style={styles.modalTitle}>Top up</Text>
          <Text style={styles.txDate}>Choose an amount. The card number is checked only, then thrown away.</Text>
          <View style={styles.amountRow}>
            {['20', '50', '100'].map((value) => (
              <TouchableOpacity key={value} style={[styles.amountChip, topUpAmount === value && styles.amountChipOn]} onPress={() => setTopUpAmount(value)}>
                <Text style={[styles.amountChipText, topUpAmount === value && styles.amountChipTextOn]}>RM {value}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput value={topUpAmount} onChangeText={setTopUpAmount} keyboardType="decimal-pad" placeholder="Amount" placeholderTextColor={theme.muted} style={styles.input} />
          <TextInput value={cardNumber} onChangeText={setCardNumber} keyboardType="number-pad" placeholder="Card number" placeholderTextColor={theme.muted} style={styles.input} />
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
                const next = await parkingController.topUp(studentId, Number(topUpAmount));
                setBalance(next);
                setTopUpOpen(false);
                setCardNumber('');
                await load();
                Alert.alert('Top up', `RM ${Number(topUpAmount).toFixed(2)} was added with card ending ${digits.slice(-4)}.`);
              } catch (error: any) {
                Alert.alert('Top up failed', error.message || 'Please try again.');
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
        </SafeAreaView>
      </Modal>

      <Modal visible={scanning} animationType="slide" onRequestClose={() => setScanning(false)}>
        <SafeAreaView style={styles.scanScreen}>
          <Text style={styles.modalTitle}>Scan penalty QR</Text>
          {Platform.OS !== 'web' && permission?.granted ? (
            <CameraView
              style={styles.camera}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                if (scanned.current || paying) return;
                scanned.current = true;
                payQr(data);
              }}
            />
          ) : (
            <TouchableOpacity style={styles.primary} onPress={requestPermission}>
              <Text style={styles.primaryText}>{Platform.OS === 'web' ? 'Type the code below' : 'Allow camera'}</Text>
            </TouchableOpacity>
          )}
          <TextInput value={qrText} onChangeText={setQrText} autoCapitalize="characters" placeholder="Or type the QR code" placeholderTextColor={theme.muted} style={styles.input} />
          <TouchableOpacity style={styles.primary} onPress={() => payQr(qrText)}>
            <Text style={styles.primaryText}>{paying ? 'Paying...' : 'Pay from wallet'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondary} onPress={() => setScanning(false)}>
            <Text style={styles.secondaryText}>Close</Text>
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
  balanceAmount: { color: '#FFFFFF', fontSize: 36, fontWeight: '800', marginVertical: 12 },
  cardActions: { flexDirection: 'row', gap: 12 },
  whiteButton: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 24, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  whiteButtonText: { color: theme.heroDeep, fontWeight: '800' },
  ghostButton: { flex: 1, borderRadius: 24, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  ghostButtonText: { color: '#FFFFFF', fontWeight: '800' },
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
  scanScreen: { flex: 1, backgroundColor: theme.canvas, padding: 20, gap: 12 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: theme.ink },
  camera: { flex: 1, borderRadius: 16, overflow: 'hidden', minHeight: 240 },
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
