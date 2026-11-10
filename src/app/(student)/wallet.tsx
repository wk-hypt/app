import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, FlatList, Modal, Platform, SafeAreaView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { parkingController } from '../../controllers/parkingController';
import { Transaction, TransactionType } from '../../models/transactions';
import { api } from '../../services/api';

const TX_LABEL: Record<TransactionType, string> = {
  topup: 'Wallet top-up',
  pass_fee: 'Pass fee',
  penalty_fine: 'Penalty',
  parking: 'Parking fee',
};

export default function WalletScreen() {
  const { currentUser } = useAuth();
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

  const renderTransactionItem = ({ item }: { item: Transaction }) => {
    const isPositive = item.type === 'topup';
    return (
      <View style={styles.transactionCard}>
        <View style={[
          styles.iconContainer,
          { backgroundColor: isPositive ? '#E7F4FC' : '#FEE2E2' }
        ]}>
          <Ionicons
            name={isPositive ? 'arrow-down-outline' : 'arrow-up-outline'}
            size={18}
            color={isPositive ? '#2E8AD4' : '#DC2626'}
          />
        </View>
        <View style={styles.transactionInfo}>
          <Text style={styles.txDescription}>{TX_LABEL[item.type] || item.type}</Text>
          <Text style={styles.txDate}>{item.id} · {new Date(item.created_at).toLocaleString()}</Text>
        </View>
        <Text style={[styles.txAmount, { color: isPositive ? '#15946A' : '#E11D48' }]}>
          {isPositive ? '+' : '-'}RM {Number(item.amount).toFixed(2)}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content"/>

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Student Wallet</Text>
      </View>

      {/* Glassmorphism Balance Card */}
      <View style={styles.balanceCard}>
        <View style={styles.balanceHeader}>
          <Text style={styles.balanceLabel}>Total Available Balance</Text>
          <Ionicons name="wallet-outline" size={20} color="#FFFFFF" />
        </View>
        
        <Text style={styles.balanceAmount}>RM {balance.toFixed(2)}</Text>
        
        <View style={styles.cardActionRow}>
          <TouchableOpacity style={styles.topUpButton} activeOpacity={0.8} onPress={() => setTopUpOpen(true)}>
            <Ionicons name="add-circle-outline" size={18} color="#2E8AD4" />
            <Text style={styles.topUpButtonText}>Top up</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.historyButton}
            activeOpacity={0.8}
            onPress={() => {
              scanned.current = false;
              setScanning(true);
            }}
          >
            <Ionicons name="qr-code-outline" size={18} color="#2E8AD4" />
            <Text style={styles.historyButtonText}>Scan penalty</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Transactions Section */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recent Transactions</Text>
        <TouchableOpacity>
          <Text style={styles.seeAllText}>View All</Text>
        </TouchableOpacity>
      </View>

      {/* Transaction List */}
      <FlatList
        data={transactions}
        keyExtractor={(item) => item.id}
        renderItem={renderTransactionItem}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<Text style={styles.txDate}>No transactions yet.</Text>}
      />

      <Modal visible={topUpOpen} animationType="slide" onRequestClose={() => setTopUpOpen(false)}>
        <SafeAreaView style={styles.scanScreen}>
          <Text style={styles.headerTitle}>Fake card top-up</Text>
          <Text style={styles.txDate}>Choose an amount. The card number is checked only, then thrown away.</Text>
          <View style={styles.amountRow}>
            {['20', '50', '100'].map((value) => (
              <TouchableOpacity key={value} style={[styles.amountChip, topUpAmount === value && styles.amountChipOn]} onPress={() => setTopUpAmount(value)}>
                <Text style={[styles.amountChipText, topUpAmount === value && styles.amountChipTextOn]}>RM {value}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            value={topUpAmount}
            onChangeText={setTopUpAmount}
            keyboardType="decimal-pad"
            placeholder="Amount"
            placeholderTextColor="#94a3b8"
            style={styles.qrInput}
          />
          <TextInput
            value={cardNumber}
            onChangeText={setCardNumber}
            keyboardType="number-pad"
            placeholder="Card number"
            placeholderTextColor="#94a3b8"
            style={styles.qrInput}
          />
          <TouchableOpacity
            style={styles.modalPrimary}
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
            <Text style={styles.modalPrimaryText}>{topping ? 'Adding...' : 'Add to wallet'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.modalClose} onPress={() => setTopUpOpen(false)}>
            <Text style={styles.modalCloseText}>Close</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>

      <Modal visible={scanning} animationType="slide" onRequestClose={() => setScanning(false)}>
        <SafeAreaView style={styles.scanScreen}>
          <Text style={styles.headerTitle}>Scan penalty QR</Text>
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
            <TouchableOpacity style={styles.modalPrimary} onPress={requestPermission}>
              <Text style={styles.modalPrimaryText}>{Platform.OS === 'web' ? 'Type the code below' : 'Allow camera'}</Text>
            </TouchableOpacity>
          )}
          <TextInput
            value={qrText}
            onChangeText={setQrText}
            autoCapitalize="characters"
            placeholder="Or type the QR code"
            placeholderTextColor="#94a3b8"
            style={styles.qrInput}
          />
          <TouchableOpacity style={styles.modalPrimary} onPress={() => payQr(qrText)}>
            <Text style={styles.modalPrimaryText}>{paying ? 'Paying...' : 'Pay from wallet'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.modalClose} onPress={() => setScanning(false)}>
            <Text style={styles.modalCloseText}>Close</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F9FD',
    paddingHorizontal: 20,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#16324F',
  },
  balanceCard: {
    backgroundColor: '#2E8AD4',
    borderRadius: 24,
    padding: 24,
    marginVertical: 12,
    boxShadow: '0 10px 20px rgba(75, 163, 232, 0.28)',
  },
  balanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  balanceLabel: {
    fontSize: 14,
    color: '#E8F6FF',
    fontWeight: '500',
  },
  balanceAmount: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 20,
  },
  cardActionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  topUpButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  topUpButtonText: {
    color: '#2E8AD4',
    fontWeight: '700',
    fontSize: 15,
  },
  historyButton: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingVertical: 12,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  historyButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 15,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#16324F',
  },
  seeAllText: {
    fontSize: 14,
    color: '#2E8AD4',
    fontWeight: '600',
  },
  listContainer: {
    paddingBottom: 120,
  },
  transactionCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#D7E8F5',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  transactionInfo: {
    flex: 1,
  },
  txDescription: {
    fontSize: 14,
    color: '#16324F',
    fontWeight: '600',
  },
  txDate: {
    fontSize: 11,
    color: '#6B8499',
    marginTop: 3,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  scanScreen: {
    flex: 1,
    backgroundColor: '#F4F9FD',
    padding: 20,
    gap: 12,
  },
  camera: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    minHeight: 240,
  },
  amountRow: { flexDirection: 'row', gap: 8 },
  amountChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D7E8F5',
  },
  amountChipOn: { backgroundColor: '#2E8AD4', borderColor: '#2E8AD4' },
  modalPrimary: {
    backgroundColor: '#2E8AD4',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  modalPrimaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  modalClose: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7E8F5',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  modalCloseText: { color: '#2E8AD4', fontWeight: '700', fontSize: 15 },
  amountChipText: { color: '#16324F', fontWeight: '700' },
  amountChipTextOn: { color: '#FFFFFF' },
  qrInput: {
    backgroundColor: '#FFFFFF',
    color: '#16324F',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D7E8F5',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
});
