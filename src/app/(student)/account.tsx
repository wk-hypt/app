import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, Pressable, View } from 'react-native';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { AccountController } from '../../controllers/student/account';
import { passController } from '../../controllers/student/pass';
import { ParkingLog } from '../../models/parking_logs';
import { Vehicles } from '../../models/vehicles';
import { api } from '../../services/api';
import { studentTheme as theme } from '../../theme/palette';

type Section = 'menu' | 'profile' | 'vehicles' | 'vehicle' | 'history';

function initialOf(value?: string | null) {
  const raw = (value || 'S').split('@')[0];
  return (raw.trim()[0] || 'S').toUpperCase();
}

function show(section: Section, id = '', from = '') {
  router.setParams({ section: section === 'menu' ? '' : section, id, from });
}

export default function StudentAccountScreen() {
  const params = useLocalSearchParams<{ section?: string; id?: string; from?: string }>();
  const section = (params.section || 'menu') as Section;
  if (section === 'vehicles') return <VehicleList />;
  if (section === 'vehicle') return <VehicleSection id={params.id} from={params.from} />;
  if (section === 'history') return <HistorySection />;
  if (section === 'profile') return <ProfileSection />;
  return <AccountMenu />;
}

function AccountMenu() {
  const { currentUser, signOut } = useAuth();
  const student = currentUser?.user_type === 'student' ? currentUser : null;
  const name = student?.full_name || 'Student';
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.profile}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{initialOf(name)}</Text></View>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.email}>{student?.email || student?.student_id}</Text>
      </View>
      <View style={styles.idCard}>
        <View>
          <Text style={styles.idLabel}>Student ID</Text>
          <Text style={styles.idValue}>{student?.student_id || '—'}</Text>
          <Text style={styles.idSchool}>{student?.programme || 'TAR UMT'}</Text>
        </View>
        <View style={styles.activePill}><Text style={styles.activeText}>Active</Text></View>
      </View>
      {[
        { label: 'Update profile', icon: 'edit' as const, section: 'profile' as const },
        { label: 'Vehicles', icon: 'directions-car' as const, section: 'vehicles' as const },
        { label: 'Parking sessions', icon: 'history' as const, section: 'history' as const },
      ].map((item) => (
        <Pressable key={item.section} style={({ pressed }) => [styles.menuRow, pressed ? { opacity: 0.7 } : null]} onPress={() => show(item.section)}>
          <MaterialIcons name={item.icon} color={theme.hero} size={18} />
          <Text style={styles.menuText}>{item.label}</Text>
          <MaterialIcons name="chevron-right" color={theme.muted} size={18} />
        </Pressable>
      ))}
      <Pressable style={({ pressed }) => [styles.menuRow, pressed ? { opacity: 0.7 } : null]} onPress={() => router.navigate({ pathname: '/pass', params: { section: '' } })}>
        <MaterialIcons name="confirmation-number" color={theme.hero} size={18} />
        <Text style={styles.menuText}>Passes</Text>
        <MaterialIcons name="chevron-right" color={theme.muted} size={18} />
      </Pressable>
      <Pressable style={({ pressed }) => [styles.menuRow, pressed ? { opacity: 0.7 } : null]} onPress={() => router.navigate({ pathname: '/wallet', params: { section: '' } })}>
        <MaterialIcons name="account-balance-wallet" color={theme.hero} size={18} />
        <Text style={styles.menuText}>Wallet</Text>
        <MaterialIcons name="chevron-right" color={theme.muted} size={18} />
      </Pressable>
      <Pressable style={({ pressed }) => [styles.logout, pressed ? { opacity: 0.7 } : null]} onPress={() => AccountController.confirmSignOut(signOut)}>
        <MaterialIcons name="logout" color={theme.danger} size={18} />
        <Text style={styles.logoutText}>Log Out</Text>
      </Pressable>
    </ScrollView>
  );
}

function ProfileSection() {
  const { currentUser, updateCurrentUser } = useAuth();
  const student = currentUser?.user_type === 'student' ? currentUser : null;
  const [fullName, setFullName] = useState(student?.full_name || '');
  const [program, setProgram] = useState(student?.programme || '');
  const [email, setEmail] = useState(student?.email || '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!student?.student_id || saving) return;
    setSaving(true);
    const updated = await AccountController.updateUserData(student.student_id, {
      full_name: fullName.trim(),
      programme: program.trim(),
      email: email.trim(),
      ...(password.trim() ? { password: password.trim() } : {}),
    });
    setSaving(false);
    if (updated) {
      updateCurrentUser(updated);
      setPassword('');
      show('menu');
    }
  };
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Back title="Update profile" subtitle={student?.student_id} />
      <View style={styles.form}>
        <Text style={styles.label}>Full name</Text>
        <TextInput value={fullName} onChangeText={setFullName} style={styles.input} />
        <Text style={styles.label}>Programme</Text>
        <TextInput value={program} onChangeText={setProgram} placeholder="Programme" placeholderTextColor={theme.muted} style={styles.input} />
        <Text style={styles.label}>Email</Text>
        <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" style={styles.input} />
        <Text style={styles.label}>New password</Text>
        <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="Leave blank to keep" placeholderTextColor={theme.muted} style={styles.input} />
        <Pressable style={({ pressed }) => [styles.save, pressed ? { opacity: 0.7 } : null]} onPress={save} disabled={saving}>
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Update profile'}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function VehicleList() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : '';
  const [cars, setCars] = useState<Vehicles[]>([]);
  const load = useCallback(async () => {
    if (!studentId) return;
    const data = await passController.getStudentPasses(studentId);
    setCars(data.cars);
  }, [studentId]);
  useEffect(() => {
    const timer = setTimeout(() => { void load().catch(() => setCars([])); }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  useLiveRefresh(load);
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Back title="Vehicles" subtitle="Plates registered on this account" />
      <Pressable style={({ pressed }) => [styles.add, pressed ? { opacity: 0.7 } : null]} onPress={() => show('vehicle', '', 'vehicles')}>
        <MaterialIcons name="add" color="#FFFFFF" size={20} />
        <Text style={styles.addText}>Register a vehicle</Text>
      </Pressable>
      {cars.length === 0 ? <Text style={styles.empty}>No vehicles yet.</Text> : null}
      {cars.map((car) => (
        <Pressable key={car.id} style={({ pressed }) => [styles.row, pressed ? { opacity: 0.7 } : null]} onPress={() => show('vehicle', car.id, 'vehicles')}>
          {car.road_tax_url ? <Image source={{ uri: car.road_tax_url }} style={styles.thumb} /> : (
            <View style={styles.icon}><MaterialIcons name="directions-car" color={theme.hero} size={18} /></View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.plate}>{car.plate_number}</Text>
            <Text style={styles.meta}>{car.car_model}{car.color ? ` · ${car.color}` : ''}</Text>
          </View>
          <MaterialIcons name="chevron-right" color={theme.muted} size={20} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function VehicleSection({ id, from }: { id?: string; from?: string }) {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : '';
  const [plateNumber, setPlateNumber] = useState('');
  const [carModel, setCarModel] = useState('');
  const [carColor, setCarColor] = useState('');
  const [roadTaxUri, setRoadTaxUri] = useState('');
  const [roadTaxBase64, setRoadTaxBase64] = useState<string | null>(null);
  const [roadTaxMime, setRoadTaxMime] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    if (!id) return;
    const car = await api.vehicles.getById(id);
    setPlateNumber(car.plate_number);
    setCarModel(car.car_model || '');
    setCarColor(car.color || '');
    setRoadTaxUri(car.road_tax_url || '');
    setRoadTaxBase64(null);
    setRoadTaxMime(null);
  }, [id]);
  useEffect(() => {
    const timer = setTimeout(() => { void load().catch(() => showToast('Could not load this vehicle.', 'error')); }, 0);
    return () => clearTimeout(timer);
  }, [load]);
  const back = () => show(from === 'vehicles' ? 'vehicles' : 'menu');
  const save = async () => {
    if (!studentId || saving) return;
    if (!plateNumber.trim() || !carModel.trim() || !carColor.trim() || !roadTaxUri.trim()) {
      Alert.alert('Missing details', 'Please fill in plate, model, color, and a road tax photo.');
      return;
    }
    try {
      setSaving(true);
      let taxUrl = roadTaxUri;
      if (roadTaxBase64 || !roadTaxUri.startsWith('http')) {
        taxUrl = await passController.uploadRoadTax(studentId, { uri: roadTaxUri, base64: roadTaxBase64, mimeType: roadTaxMime });
      }
      if (id) await passController.updateVehicle(id, plateNumber, carModel, carColor, taxUrl);
      else await passController.registerVehicle(studentId, plateNumber, carModel, carColor, taxUrl);
      showToast(id ? 'Vehicle updated.' : 'Vehicle saved.');
      back();
    } catch (error: unknown) {
      Alert.alert('Could not save vehicle', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };
  const remove = () => {
    if (!id) return;
    Alert.alert('Delete vehicle', `Remove ${plateNumber}? Its passes and parking sessions are removed with it. The wallet balance stays as it is.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await passController.deleteVehicle(id);
          showToast(`${plateNumber} was removed.`);
          back();
        } catch (error: unknown) {
          showToast(error instanceof Error ? error.message : 'Could not delete the vehicle.', 'error');
        }
      } },
    ]);
  };
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Back title={id ? 'Vehicle details' : 'Register a vehicle'} onBack={back} />
      {roadTaxUri ? <Image source={{ uri: roadTaxUri }} style={styles.photo} contentFit="cover" /> : null}
      <TextInput placeholder="Plate number" placeholderTextColor={theme.muted} value={plateNumber} onChangeText={setPlateNumber} autoCapitalize="characters" style={styles.input} />
      <TextInput placeholder="Model" placeholderTextColor={theme.muted} value={carModel} onChangeText={setCarModel} style={styles.input} />
      <TextInput placeholder="Color" placeholderTextColor={theme.muted} value={carColor} onChangeText={setCarColor} style={styles.input} />
      <Pressable onPress={async () => {
        const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.7, base64: true });
        const asset = result.canceled ? null : result.assets[0];
        if (asset?.uri && asset.base64) {
          setRoadTaxUri(asset.uri);
          setRoadTaxBase64(asset.base64);
          setRoadTaxMime(asset.mimeType ?? null);
        }
      }} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
        <Text style={styles.link}>{roadTaxUri ? 'Change road tax photo' : 'Upload road tax photo'}</Text>
      </Pressable>
      <Pressable style={({ pressed }) => [styles.save, pressed ? { opacity: 0.7 } : null]} onPress={save} disabled={saving}>
        <Text style={styles.saveText}>{saving ? 'Saving...' : id ? 'Update vehicle' : 'Save vehicle'}</Text>
      </Pressable>
      {id ? (
        <Pressable style={({ pressed }) => [styles.delete, pressed ? { opacity: 0.7 } : null]} onPress={remove}>
          <MaterialIcons name="delete-outline" color={theme.danger} size={18} />
          <Text style={styles.deleteText}>Delete vehicle</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

function HistorySection() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : '';
  const [rows, setRows] = useState<{ log: ParkingLog; plate: string; zone: string }[]>([]);
  const [note, setNote] = useState('');
  const load = useCallback(() => {
    if (!studentId) return;
    Promise.all([
      api.parking_logs.getByStudent(studentId),
      api.parking_zones.getAll(),
      api.vehicles.getByUserId(studentId),
    ]).then(([logs, zones, cars]) => {
      setRows(logs.map((log) => ({
        log,
        plate: cars.find((car) => car.id === log.vehicle_id)?.plate_number || 'Vehicle',
        zone: zones.find((zone) => zone.id === log.zone_id)?.zone_name || 'Campus zone',
      })));
      setNote('');
    }).catch((error: unknown) => setNote(error instanceof Error ? error.message : 'Could not load your parking sessions.'));
  }, [studentId]);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);
  useLiveRefresh(load);
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Back title="Parking sessions" subtitle="Your own parking log" />
      {note ? <Text style={styles.empty}>{note}</Text> : null}
      {rows.length === 0 && !note ? <Text style={styles.empty}>No parking sessions yet.</Text> : null}
      {rows.map(({ log, plate, zone }) => (
        <View key={log.id} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.plate}>{zone}</Text>
            <Text style={styles.meta}>{plate} · {log.status}</Text>
            <Text style={styles.meta}>{log.parked_at ? new Date(log.parked_at).toLocaleString() : ''}</Text>
          </View>
          <Text style={styles.plate}>{log.fee != null ? `RM ${Number(log.fee).toFixed(2)}` : '—'}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

function Back({ title, subtitle, onBack }: { title: string; subtitle?: string; onBack?: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable style={({ pressed }) => [styles.back, pressed ? { opacity: 0.7 } : null]} onPress={onBack || (() => show('menu'))}>
        <MaterialIcons name="chevron-left" color={theme.hero} size={26} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={styles.headerTitle}>{title}</Text>
        {subtitle ? <Text style={styles.meta}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.canvas },
  content: { padding: 20, paddingBottom: 150, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  back: { width: 40, height: 40, borderRadius: 14, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: theme.ink },
  form: { backgroundColor: theme.surface, borderRadius: 18, padding: 14, gap: 6 },
  label: { color: theme.muted, fontSize: 12, marginTop: 6 },
  input: { backgroundColor: theme.surface, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, color: theme.ink },
  save: { marginTop: 8, backgroundColor: theme.hero, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  saveText: { color: '#FFFFFF', fontWeight: '800' },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.hero, borderRadius: 16, paddingVertical: 14 },
  addText: { color: '#FFFFFF', fontWeight: '800' },
  empty: { color: theme.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surface, borderRadius: 18, padding: 14 },
  thumb: { width: 48, height: 48, borderRadius: 12 },
  icon: { width: 48, height: 48, borderRadius: 12, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' },
  plate: { fontWeight: '800', color: theme.ink, fontSize: 16 },
  meta: { color: theme.muted, marginTop: 2, fontSize: 12 },
  photo: { width: '100%', height: 180, borderRadius: 18, backgroundColor: theme.surface },
  link: { color: theme.hero, fontWeight: '700' },
  delete: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingVertical: 8 },
  deleteText: { color: theme.danger, fontWeight: '800' },
  profile: { alignItems: 'center', marginBottom: 20 },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: theme.hero, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  avatarText: { color: '#FFFFFF', fontSize: 32, fontWeight: '800' },
  name: { fontSize: 22, fontWeight: '800', color: theme.ink },
  email: { color: theme.muted, marginTop: 4, fontSize: 16 },
  idCard: { backgroundColor: theme.surface, borderRadius: 20, padding: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  idLabel: { color: theme.muted, fontSize: 14 },
  idValue: { fontSize: 24, fontWeight: '800', color: theme.ink, marginTop: 4 },
  idSchool: { color: theme.muted, marginTop: 6, fontSize: 15 },
  activePill: { backgroundColor: '#E8F8EF', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  activeText: { color: theme.success, fontWeight: '800', fontSize: 12 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surface, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 18, marginBottom: 12 },
  menuText: { flex: 1, fontWeight: '700', color: theme.ink, fontSize: 16, lineHeight: 22 },
  logout: { marginTop: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingVertical: 14 },
  logoutText: { color: theme.danger, fontWeight: '800' },
});
