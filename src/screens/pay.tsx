import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, Text, TextInput, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { parkingController } from '../controllers/student_page_Controller/parkingController';
import { penaltyNoticeCode } from '../rules/penaltyNotice';
import { confirmPaymentBiometric } from '../services/biometric';
import { useLayout } from '../theme/useLayout';

export default function PayScreen() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [permission, requestPermission] = useCameraPermissions();
  const [qrText, setQrText] = useState('');
  const [dueAmount, setDueAmount] = useState<number | null>(null);
  const [dueCount, setDueCount] = useState(0);
  const [dueLabel, setDueLabel] = useState('Amount to pay');
  const [paying, setPaying] = useState(false);
  const scanned = useRef(false);
  const layout = useLayout();

  const fillAmount = async (code: string) => {
    if (!studentId || !code.trim()) return;
    try {
      const due = await parkingController.amountForNotice(studentId, code);
      setQrText(code.trim());
      setDueAmount(due.amount);
      setDueCount(due.count);
      setDueLabel(due.label);
    } catch (error: unknown) {
      setDueAmount(null);
      setDueCount(0);
      scanned.current = false;
      Alert.alert('Penalty', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const pay = async () => {
    if (!studentId || !qrText.trim() || paying || dueAmount == null) return;
    try {
      setPaying(true);
      await confirmPaymentBiometric(studentId);
      const paid = await parkingController.payPenaltyByQr(studentId, qrText);
      showToast(`Paid RM ${Number(paid.amount).toFixed(2)} from your wallet.`);
      router.setParams({ section: '', id: '' });
    } catch (error: unknown) {
      Alert.alert('Payment failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setPaying(false);
    }
  };

  return (
    <SafeAreaView style={[styles.page, { paddingBottom: layout.tabHeight }]} edges={['bottom']}>
      <View style={styles.head}>
        <Pressable onPress={() => router.setParams({ section: '', id: '' })} style={({ pressed }) => [styles.close, pressed ? { opacity: 0.7 } : null]}>
          <MaterialIcons name="close" color="#FFFFFF" size={18} />
        </Pressable>
        <Text style={styles.title}>Scan to pay</Text>
      </View>
      <Text style={styles.hint}>Point the camera at the notice QR. Each violation type has its own code, and only that fine fills in. Face ID, Touch ID, or a fingerprint confirms the payment.</Text>
      <View style={styles.frame}>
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
          <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={requestPermission}>
            <Text style={styles.primaryText}>{Platform.OS === 'web' ? 'Type the code below' : 'Allow camera'}</Text>
          </Pressable>
        )}
      </View>
      <TextInput
        value={qrText}
        onChangeText={(text) => { setQrText(text); setDueAmount(null); }}
        onEndEditing={() => { if (qrText.trim()) void fillAmount(qrText); }}
        autoCapitalize="characters"
        placeholder={penaltyNoticeCode('double-park')}
        placeholderTextColor="#94A3B8"
        style={styles.input}
      />
      <View style={styles.due}>
        <Text style={styles.dueLabel}>{dueCount > 1 ? `${dueCount} unpaid · ${dueLabel}` : dueLabel}</Text>
        <Text style={styles.dueAmount}>{dueAmount == null ? 'RM —' : `RM ${dueAmount.toFixed(2)}`}</Text>
      </View>
      <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={pay} disabled={dueAmount == null || paying}>
        <Text style={styles.primaryText}>{paying ? 'Paying...' : 'Pay from wallet'}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0F172A', padding: 20, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  hint: { color: '#CBD5E1', fontSize: 13 },
  frame: { flex: 1, borderRadius: 24, overflow: 'hidden', borderWidth: 2, borderColor: '#38BDF8', minHeight: 220, justifyContent: 'center' },
  camera: { flex: 1, minHeight: 220 },
  input: { backgroundColor: '#1E293B', color: '#FFFFFF', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14 },
  due: { backgroundColor: '#1E293B', borderRadius: 16, padding: 16 },
  dueLabel: { color: '#94A3B8', fontSize: 13, fontWeight: '700' },
  dueAmount: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: 4 },
  primary: { backgroundColor: '#2F80ED', paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontWeight: '800' },
});
