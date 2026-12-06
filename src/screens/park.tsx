import { Ionicons } from '@expo/vector-icons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DbPicker } from '../component/DbPicker';
import { BlueScene, SceneBody } from '../component/Scene';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { parkingController } from '../controllers/student/parking';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { ParkingLog } from '../models/parking_logs';
import { ParkingPasses } from '../models/parking_passes';
import { ParkingZone } from '../models/parking_zones';
import { Vehicles } from '../models/vehicles';
import { parkingStayFee, vehicleHeldPass } from '../rules/parkingFees';
import { heldOnDay, todayKey } from '../rules/zoneHolds';
import { api } from '../services/api';
import { confirmPaymentBiometric } from '../services/biometric';
import { studentTheme as theme } from '../theme/palette';

function parkedFor(iso?: string) {
  if (!iso) return 'Just started';
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

export default function RegisterParkingScreen() {
  const { zone: zoneId } = useLocalSearchParams<{ zone?: string }>();
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [zone, setZone] = useState<ParkingZone | null>(null);
  const [cars, setCars] = useState<Vehicles[]>([]);
  const [selectedCarId, setSelectedCarId] = useState('');
  const [balance, setBalance] = useState(0);
  const [walletOn, setWalletOn] = useState(false);
  const [open, setOpen] = useState<ParkingLog | null>(null);
  const [openZoneName, setOpenZoneName] = useState('');
  const [passes, setPasses] = useState<ParkingPasses[]>([]);
  const [held, setHeld] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    if (!studentId) {
      setLoading(false);
      return;
    }
    try {
      const [vehicleRows, wallet, session, zones, passes, holds] = await Promise.all([
        api.vehicles.getByUserId(studentId),
        api.wallets.getByStudent(studentId),
        parkingController.openSession(studentId),
        api.parking_zones.getAll(),
        api.parking_passes.getByUser(studentId),
        api.zone_holds.list(),
      ]);
      setPasses(passes);
      setCars(vehicleRows);
      setSelectedCarId((current) => current || vehicleRows[0]?.id || '');
      setWalletOn(Boolean(wallet));
      setBalance(Number(wallet?.balance ?? 0));
      setOpen(session);
      const chosen = zones.find((item) => item.id === zoneId) ?? null;
      const parked = session ? zones.find((item) => item.id === session.zone_id) : null;
      const shown = parked ?? chosen;
      setZone(shown);
      setHeld(shown ? heldOnDay(holds, shown.id, todayKey()) : 0);
      setOpenZoneName(parked?.zone_name || '');
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Could not load parking.', 'error');
    } finally {
      setLoading(false);
    }
  }, [studentId, zoneId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  useLiveRefresh(load);

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [open]);

  const goBack = () => {
    router.setParams({ section: '' });
  };

  const register = async () => {
    if (!studentId || !zone || busy) return;
    if (!selectedCarId) {
      Alert.alert('Add a vehicle', 'Add a vehicle before parking.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Add a vehicle', onPress: () => router.navigate({ pathname: '/account', params: { section: 'vehicle' } }) },
      ]);
      return;
    }
    try {
      setBusy(true);
      await parkingController.registerParking(studentId, selectedCarId, zone.id);
      showToast('Parking recorded.');
      await load();
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Could not register parking.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exitAndPay = async () => {
    if (!studentId || busy) return;
    if (open && parkingController.canCancelParking(open.parked_at, now)) {
      showToast('Wait 15 minutes, or cancel now.', 'error');
      return;
    }
    try {
      await confirmPaymentBiometric(studentId);
      setBusy(true);
      const result = await parkingController.exitParking(studentId);
      showToast(`Charged RM ${result.fee.toFixed(2)}.`);
      await load();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '';
      if (message && message !== 'Payment cancelled.') showToast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const removeSession = async () => {
    if (!studentId || busy || !open || !parkingController.canCancelParking(open.parked_at)) return;
    try {
      await confirmPaymentBiometric(studentId);
      setBusy(true);
      await parkingController.cancelParking(studentId);
      await load();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '';
      if (message && message !== 'Payment cancelled.') showToast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <BlueScene>
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={theme.hero} />
        </View>
      </BlueScene>
    );
  }

  const plate = cars.find((car) => car.id === open?.vehicle_id)?.plate_number;
  const canCancel = open ? parkingController.canCancelParking(open.parked_at, now) : false;
  const carId = open?.vehicle_id || selectedCarId;
  const passAt = open ? new Date(open.parked_at).getTime() : now;
  const hasPass = vehicleHeldPass(passes, carId, passAt, now);
  const fee = open ? parkingStayFee(hasPass, open.parked_at, now) : 0;
  const spaces = zone ? Math.max(0, Number(zone.total_slots || 0) - Number(zone.occupied_slots || 0) - held) : 0;
  const closed = zone?.status === 'Under Maintenance' || zone?.status === 'Closed';
  const short = balance < fee;

  return (
    <BlueScene>
    <SceneBody>
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Pressable style={({ pressed }) => [styles.back, pressed ? { opacity: 0.7 } : null]} onPress={goBack} accessibilityLabel="Back to map">
          <Ionicons name="chevron-back" size={22} color={theme.hero} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{open ? 'Parking session' : 'Register parking'}</Text>
          {open ? <Text style={styles.headerSub}>Pay when you leave</Text> : null}
        </View>
      </View>

      {!zone ? (
        <View style={styles.empty}>
          <MaterialIcons name="place" color={theme.hero} size={28} />
          <Text style={styles.zone}>Choose a zone on the map first.</Text>
          <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={goBack}>
            <Text style={styles.primaryText}>Back to map</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <LinearGradient colors={['#1C91F8', '#32ABFC']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <Image source={require('../../assets/images/car_image.png')} style={styles.heroImage} contentFit="cover" contentPosition="right" />
            <LinearGradient colors={['#1C91F8', 'rgba(28,145,248,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.heroFade} pointerEvents="none" />
            <View style={styles.heroCopy}>
              <Text style={styles.heroLabel}>{open ? 'Parked now' : closed ? zone.status : 'Selected zone'}</Text>
              <Text style={styles.heroTitle}>{open ? (plate || 'Your vehicle') : zone.zone_name}</Text>
              <Text style={styles.heroMeta}>
                {open
                  ? `${openZoneName || zone.zone_name}  ·  ${parkedFor(open.parked_at)}`
                  : closed
                    ? 'This zone is not taking cars.'
                    : `${spaces} space${spaces === 1 ? '' : 's'} left`}
              </Text>
            </View>
          </LinearGradient>

          <Text style={styles.section}>Exit fee</Text>
          <View style={styles.fees}>
            <View style={[styles.fee, hasPass && styles.feeOn]}>
              <Text style={[styles.feeLabel, hasPass && styles.feeLabelOn]}>With pass</Text>
              <Text style={[styles.feeAmount, hasPass && styles.feeAmountOn]}>RM {parkingController.fees.perHour}/hr</Text>
              <Text style={styles.feeTag}>Max RM {parkingController.fees.withPass} per day</Text>
            </View>
            <View style={[styles.fee, !hasPass && styles.feeOn]}>
              <Text style={[styles.feeLabel, !hasPass && styles.feeLabelOn]}>No pass</Text>
              <Text style={[styles.feeAmount, !hasPass && styles.feeAmountOn]}>RM {parkingController.fees.perHour}/hr</Text>
              <Text style={styles.feeTag}>Max RM {parkingController.fees.withoutPass} per day</Text>
            </View>
          </View>

          <Pressable style={({ pressed }) => [styles.wallet, pressed ? { opacity: 0.7 } : null]} onPress={() => router.navigate('/wallet')}>
            <View style={styles.walletIcon}><MaterialIcons name="account-balance-wallet" color={theme.hero} size={20} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.walletLabel}>Wallet</Text>
              <Text style={styles.walletAmount}>RM {balance.toFixed(2)}</Text>
            </View>
            <Text style={[styles.walletHint, (short || !walletOn) && styles.walletShort]}>{walletOn ? (short ? `Need RM ${fee.toFixed(2)}` : 'Enough to exit') : 'Activate wallet'}</Text>
          </Pressable>

          {open ? null : (
            <View style={styles.card}>
              <Text style={styles.section}>Vehicle</Text>
              {cars.length === 0 ? (
                <Pressable style={({ pressed }) => [styles.addCar, pressed ? { opacity: 0.7 } : null]} onPress={() => {
                  Alert.alert('No vehicle', 'Add a vehicle?', [
                    { text: 'No', style: 'cancel' },
                    { text: 'Yes', onPress: () => router.navigate({ pathname: '/account', params: { section: 'vehicle' } }) },
                  ]);
                }}>
                  <MaterialIcons name="directions-car" color={theme.hero} size={22} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.addTitle}>No vehicle</Text>
                    <Text style={styles.meta}>Tap to add one.</Text>
                  </View>
                  <MaterialIcons name="chevron-right" color={theme.hero} size={20} />
                </Pressable>
              ) : (
                <DbPicker
                  label="Registered vehicles"
                  tint={theme.hero}
                  ink={theme.ink}
                  muted={theme.muted}
                  field={theme.canvas}
                  surface={theme.surface}
                  value={selectedCarId}
                  options={cars.map((car) => ({ value: car.id, label: `${car.plate_number} · ${car.car_model}` }))}
                  onChange={setSelectedCarId}
                />
              )}
            </View>
          )}

          {open ? (
            <View style={styles.actions}>
              {canCancel ? (
                <Pressable style={({ pressed }) => [[styles.secondary, styles.action], pressed ? { opacity: 0.7 } : null]} disabled={busy} onPress={removeSession}>
                  <Text style={styles.secondaryText}>Cancel</Text>
                </Pressable>
              ) : null}
              <Pressable style={({ pressed }) => [[styles.primary, styles.action, (busy || canCancel) && styles.primaryOff], pressed ? { opacity: 0.7 } : null]} disabled={busy} onPress={exitAndPay}>
                <Text style={styles.primaryText}>{busy ? 'Please wait' : `Exit and pay RM ${fee.toFixed(0)}`}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable style={({ pressed }) => [[styles.primary, (busy || !selectedCarId || closed) && styles.primaryOff], pressed ? { opacity: 0.7 } : null]} disabled={busy || !selectedCarId || closed} onPress={register}>
              <Text style={styles.primaryText}>{busy ? 'Please wait' : 'Register parking'}</Text>
            </Pressable>
          )}
        </>
      )}
    </ScrollView>
    </SceneBody>
    </BlueScene>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: 'transparent' },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  content: { padding: 20, paddingBottom: 150 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  back: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface },
  title: { fontSize: 22, fontWeight: '800', color: theme.ink },
  headerSub: { color: theme.muted, fontSize: 13, marginTop: 2 },
  hero: { borderRadius: 22, minHeight: 148, overflow: 'hidden', justifyContent: 'center', marginBottom: 18 },
  heroImage: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '58%' },
  heroFade: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '72%' },
  heroCopy: { maxWidth: '70%', padding: 18 },
  heroLabel: { color: '#D6E9FF', fontSize: 13, fontWeight: '600' },
  heroTitle: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', marginTop: 4 },
  heroMeta: { color: '#E7F2FF', marginTop: 6, fontSize: 13 },
  section: { fontSize: 17, fontWeight: '800', color: theme.ink, marginBottom: 10 },
  fees: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  fee: { flex: 1, backgroundColor: theme.surface, borderRadius: 18, padding: 14, borderWidth: 1.5, borderColor: 'transparent' },
  feeOn: { borderColor: theme.hero, backgroundColor: '#EAF4FF' },
  feeLabel: { color: theme.muted, fontSize: 12, fontWeight: '700' },
  feeLabelOn: { color: theme.heroDeep },
  feeAmount: { color: theme.ink, fontSize: 24, fontWeight: '800', marginTop: 4 },
  feeAmountOn: { color: theme.heroDeep },
  feeTag: { marginTop: 6, color: theme.hero, fontSize: 12, fontWeight: '700' },
  wallet: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surface, borderRadius: 18, padding: 14, marginBottom: 16 },
  walletIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' },
  walletLabel: { color: theme.muted, fontSize: 12, fontWeight: '700' },
  walletAmount: { color: theme.ink, fontSize: 18, fontWeight: '800' },
  walletHint: { color: theme.success, fontWeight: '700', fontSize: 12 },
  walletShort: { color: theme.danger },
  card: { backgroundColor: theme.surface, borderRadius: 22, padding: 16, marginBottom: 16 },
  addCar: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addTitle: { fontWeight: '800', color: theme.ink, marginBottom: 2 },
  meta: { color: theme.muted, fontSize: 13, lineHeight: 18 },
  note: { color: theme.muted, fontSize: 13, lineHeight: 19, marginBottom: 16 },
  empty: { backgroundColor: theme.surface, borderRadius: 22, padding: 18, gap: 12, alignItems: 'flex-start' },
  zone: { fontSize: 16, fontWeight: '800', color: theme.ink },
  actions: { flexDirection: 'row', gap: 8 },
  primary: { backgroundColor: theme.hero, borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  primaryOff: { opacity: 0.45 },
  primaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  secondary: { backgroundColor: theme.surface, borderRadius: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 1.5, borderColor: theme.line },
  action: { flex: 1 },
  secondaryText: { color: theme.ink, fontWeight: '800' },
});
