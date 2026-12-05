import { Ionicons } from '@expo/vector-icons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image, type ImageStyle } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BluePill, BlueScene, CampusArt, SceneBody } from '../../component/Scene';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { AccountController } from '../../controllers/student/account';
import { parkingController } from '../../controllers/student/parking';
import { passController } from '../../controllers/student/pass';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { ParkingLog } from '../../models/parking_logs';
import { Vehicles } from '../../models/vehicles';
import { DbPicker } from '../../component/DbPicker';
import { CAR_COLORS, TARUMT_PROGRAMMES, choiceOptions } from '../../rules/choices';
import { clip, emailError, fieldMax, limitError, passwordError, plateFormatError } from '../../rules/fields';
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

function RoadTaxPhoto({ uri, style, fallback }: { uri?: string | null; style: StyleProp<ImageStyle>; fallback: ReactNode }) {
  const url = typeof uri === 'string' ? uri.trim() : '';
  if (!url) return fallback;
  return (
    <Image
      key={url}
      source={{ uri: url }}
      style={style}
      contentFit="cover"
      cachePolicy="none"
    />
  );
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
        <View style={styles.idBody}>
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
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!student?.student_id || saving) return;
    const problem = limitError('name', fullName) || emailError(email) || passwordError(password, true);
    if (problem || !program.trim()) {
      showToast(problem || 'Choose a programme.', 'error');
      return;
    }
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
    <BlueScene>
    <SceneBody>
    <ScrollView style={styles.clear} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Back title="Update profile" subtitle={student?.student_id} />
      <View style={styles.form}>
        <View style={styles.field}>
          <Text style={styles.label}>Full name</Text>
          <TextInput value={fullName} onChangeText={(text) => setFullName(clip('name', text))} maxLength={fieldMax('name')} placeholder="Your name" placeholderTextColor="#8AA0B8" style={styles.input} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Programme</Text>
          <DbPicker compact label="Programme" value={program} options={choiceOptions(TARUMT_PROGRAMMES, program)} onChange={setProgram} tint="#4C8DEF" ink="#1E3A5F" muted="#8AA0B8" field="#F4F8FD" surface="#FFFFFF" />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <TextInput value={email} onChangeText={(text) => setEmail(clip('email', text))} maxLength={fieldMax('email')} autoCapitalize="none" keyboardType="email-address" placeholder="name@email.com" placeholderTextColor="#8AA0B8" style={styles.input} />
        </View>
        <View style={styles.field}>
          <Text style={styles.label}>New password</Text>
          <View style={styles.passwordRow}>
            <TextInput value={password} onChangeText={(text) => setPassword(clip('password', text))} maxLength={fieldMax('password')} secureTextEntry={!showPassword} autoCapitalize="none" placeholder="Leave blank to keep" placeholderTextColor="#8AA0B8" style={styles.passwordInput} />
            <Pressable onPress={() => setShowPassword((shown) => !shown)} accessibilityLabel={showPassword ? 'Hide password' : 'Show password'} style={({ pressed }) => [styles.eye, pressed ? { opacity: 0.7 } : null]}>
              <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={22} color="#8AA0B8" />
            </Pressable>
          </View>
        </View>
        <Pressable style={({ pressed }) => [styles.save, pressed ? { opacity: 0.7 } : null]} onPress={save} disabled={saving}>
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Update profile'}</Text>
        </Pressable>
      </View>
    </ScrollView>
    </SceneBody>
    </BlueScene>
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
  const insets = useSafeAreaInsets();
  return (
    <BlueScene>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.vehiclePage, { paddingTop: insets.top + 12 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.vehicleHead}>
          <Pressable style={({ pressed }) => [styles.roundBack, pressed ? { opacity: 0.7 } : null]} onPress={() => show('menu')}>
            <MaterialIcons name="chevron-left" color="#4C8DEF" size={28} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.vehicleTitle}>Vehicles</Text>
            <Text style={styles.vehicleSubtitle}>Plates registered on this account</Text>
          </View>
        </View>
        <BluePill label="Register a vehicle" onPress={() => show('vehicle', '', 'vehicles')} />
        <View style={styles.vehicleList}>
          {cars.map((car) => (
            <Pressable key={car.id} style={({ pressed }) => [styles.vehicleCard, pressed ? { opacity: 0.7 } : null]} onPress={() => show('vehicle', car.id, 'vehicles')}>
              <View collapsable={false}>
                <RoadTaxPhoto
                  uri={car.road_tax_url}
                  style={styles.thumb}
                  fallback={<View style={styles.vehicleIcon}><MaterialIcons name="directions-car" color="#4C8DEF" size={22} /></View>}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.vehiclePlate}>{car.plate_number}</Text>
                <Text style={styles.vehicleMeta}>{car.car_model}{car.color ? ` · ${car.color}` : ''}</Text>
              </View>
              <MaterialIcons name="chevron-right" color="#A8B9C9" size={22} />
            </Pressable>
          ))}
        </View>
        <View style={{ flexGrow: 1 }} />
        <CampusArt />
      </ScrollView>
    </BlueScene>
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
    const plateProblem = limitError('plate', plateNumber) || (!id ? plateFormatError(plateNumber) : null);
    if (plateProblem || !carModel.trim() || !carColor.trim()) {
      Alert.alert('Check the vehicle', plateProblem || 'Enter the model and colour.');
      return;
    }
    if (!roadTaxUri.trim()) {
      Alert.alert('Road tax photo', 'Upload a road tax photo.');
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
      showToast('Saved.');
      back();
    } catch (error: unknown) {
      Alert.alert('Could not save vehicle', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    if (!id) return;
    try {
      const car = await api.vehicles.getById(id);
      if (await api.penalties.hasUnpaidForPlate(car.plate_number)) {
        showToast('This vehicle has an unpaid penalty.', 'error');
        return;
      }
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Could not delete the vehicle.', 'error');
      return;
    }
    Alert.alert('Delete vehicle', `Remove ${plateNumber}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await passController.deleteVehicle(id);
          showToast('Vehicle removed.');
          back();
        } catch (error: unknown) {
          showToast(error instanceof Error ? error.message : 'Could not delete the vehicle.', 'error');
        }
      } },
    ]);
  };
  const insets = useSafeAreaInsets();
  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.7, base64: true });
    const asset = result.canceled ? null : result.assets[0];
    if (asset?.uri && asset.base64) {
      setRoadTaxUri(asset.uri);
      setRoadTaxBase64(asset.base64);
      setRoadTaxMime(asset.mimeType ?? null);
    }
  };
  return (
    <BlueScene>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.vehiclePage, { paddingTop: insets.top + 12 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.vehicleHead}>
          <Pressable style={({ pressed }) => [styles.roundBack, pressed ? { opacity: 0.7 } : null]} onPress={back}>
            <MaterialIcons name="chevron-left" color="#4C8DEF" size={28} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.vehicleTitle}>{id ? 'Vehicle' : 'New vehicle'}</Text>
            <Text style={styles.vehicleSubtitle}>{id ? 'Plate, model and road tax' : 'Add a plate to this account'}</Text>
          </View>
        </View>
        <View style={styles.detailHero}>
          <RoadTaxPhoto
            uri={roadTaxUri}
            style={styles.detailPhoto}
            fallback={<View style={styles.detailIcon}><MaterialIcons name="directions-car" color="#4C8DEF" size={36} /></View>}
          />
          <Text style={styles.detailPlate}>{plateNumber.trim() || 'PLATE'}</Text>
          <Text style={styles.vehicleMeta}>{carModel.trim() || 'Model'}{carColor.trim() ? ` · ${carColor.trim()}` : ''}</Text>
        </View>
        <View style={styles.detailForm}>
          <Text style={styles.detailLabel}>Plate number</Text>
          <TextInput value={plateNumber} onChangeText={(text) => setPlateNumber(clip('plate', text))} maxLength={fieldMax('plate')} autoCapitalize="characters" placeholder="ABC 1234" placeholderTextColor="#A8B9C9" style={styles.detailInput} />
          <Text style={styles.detailLabel}>Model</Text>
          <TextInput value={carModel} onChangeText={setCarModel} placeholder="Proton S70" placeholderTextColor="#A8B9C9" style={styles.detailInput} />
          <Text style={styles.detailLabel}>Color</Text>
          <DbPicker compact label="Color" value={carColor} options={choiceOptions(CAR_COLORS, carColor)} onChange={setCarColor} tint="#4C8DEF" ink="#1E3A5F" muted="#A8B9C9" field="#F4F8FD" surface="#FFFFFF" />
          <Pressable onPress={pickPhoto} style={({ pressed }) => [styles.photoRow, pressed ? { opacity: 0.7 } : null]}>
            <MaterialIcons name="photo-camera" color="#4C8DEF" size={18} />
            <Text style={styles.photoRowText}>{roadTaxUri ? 'Change road tax photo' : 'Upload road tax photo'}</Text>
          </Pressable>
        </View>
        <Pressable style={({ pressed }) => [styles.detailSave, pressed ? { opacity: 0.86 } : null]} onPress={save} disabled={saving}>
          <Text style={styles.saveText}>{saving ? 'Saving...' : id ? 'Save changes' : 'Save vehicle'}</Text>
        </Pressable>
        {id ? (
          <Pressable style={({ pressed }) => [styles.delete, pressed ? { opacity: 0.7 } : null]} onPress={remove}>
            <MaterialIcons name="delete-outline" color={theme.danger} size={18} />
            <Text style={styles.deleteText}>Remove this vehicle</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </BlueScene>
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
  const remove = (logId: string) => {
    Alert.alert('Delete session', 'Delete this session?', [
      { text: 'Back', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await parkingController.removeExitedSession(studentId, logId);
            showToast('Session removed.');
            load();
          } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : 'Could not delete the session.', 'error');
          }
        },
      },
    ]);
  };
  return (
    <BlueScene>
    <SceneBody>
    <ScrollView style={styles.clear} contentContainerStyle={styles.content}>
      <Back title="Parking sessions" />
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
          {String(log.status).toLowerCase() === 'exited' ? (
            <Pressable onPress={() => remove(log.id)} hitSlop={8} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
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
  clear: { flex: 1, backgroundColor: 'transparent' },
  vehiclePage: { flexGrow: 1, paddingHorizontal: 22, paddingBottom: 130 },
  vehicleHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 22 },
  roundBack: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' },
  vehicleTitle: { fontSize: 28, fontWeight: '800', color: '#1E3A5F' },
  vehicleSubtitle: { color: '#8AA0B8', fontSize: 14, marginTop: 2 },
  vehicleList: { marginTop: 16, gap: 12 },
  vehicleCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 14, paddingVertical: 12, shadowColor: '#8FB4DE', shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  vehicleIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E7F1FF', alignItems: 'center', justifyContent: 'center' },
  vehiclePlate: { fontWeight: '800', color: '#1E3A5F', fontSize: 16 },
  vehicleMeta: { color: '#8AA0B8', marginTop: 2, fontSize: 13 },
  detailHero: { alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 28, paddingVertical: 22, paddingHorizontal: 16, marginBottom: 14, shadowColor: '#8FB4DE', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 2 },
  detailPhoto: { width: '100%', height: 150, borderRadius: 18, marginBottom: 14, backgroundColor: '#E7F1FF', alignSelf: 'stretch' },
  detailIcon: { width: 72, height: 72, borderRadius: 24, backgroundColor: '#E7F1FF', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  detailPlate: { fontSize: 26, fontWeight: '800', color: '#1E3A5F', letterSpacing: 1 },
  detailForm: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 16, gap: 6, shadowColor: '#8FB4DE', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  detailLabel: { color: '#8AA0B8', fontSize: 12, fontWeight: '700', marginTop: 8 },
  detailInput: { backgroundColor: '#F4F8FD', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, color: '#1E3A5F', fontSize: 16 },
  photoRow: { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, borderWidth: 1, borderColor: '#D5E4F5', paddingVertical: 12 },
  photoRowText: { color: '#4C8DEF', fontWeight: '700' },
  detailSave: { marginTop: 16, backgroundColor: '#4C8DEF', borderRadius: 26, paddingVertical: 16, alignItems: 'center' },
  content: { padding: 20, paddingBottom: 150, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  back: { width: 40, height: 40, borderRadius: 14, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: theme.ink },
  form: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 18, gap: 16, shadowColor: '#8FB4DE', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 2 },
  field: { gap: 8 },
  label: { color: '#1E3A5F', fontSize: 14, fontWeight: '800' },
  input: { backgroundColor: '#F4F8FD', borderWidth: 1.5, borderColor: '#B9D0E8', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 16, color: '#1E3A5F', fontSize: 17, fontWeight: '600' },
  passwordRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F4F8FD', borderWidth: 1.5, borderColor: '#B9D0E8', borderRadius: 16 },
  passwordInput: { flex: 1, paddingHorizontal: 16, paddingVertical: 16, color: '#1E3A5F', fontSize: 17, fontWeight: '600' },
  eye: { paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center' },
  save: { marginTop: 4, backgroundColor: '#4C8DEF', borderRadius: 26, paddingVertical: 16, alignItems: 'center' },
  saveText: { color: '#FFFFFF', fontWeight: '800' },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.hero, borderRadius: 16, paddingVertical: 14 },
  addText: { color: '#FFFFFF', fontWeight: '800' },
  empty: { color: theme.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surface, borderRadius: 18, padding: 14 },
  thumb: { width: 48, height: 48, borderRadius: 12, flexShrink: 0, backgroundColor: '#E7F1FF' },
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
  idCard: { backgroundColor: theme.surface, borderRadius: 20, padding: 22, flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 18 },
  idBody: { flex: 1, minWidth: 0 },
  idLabel: { color: theme.muted, fontSize: 14 },
  idValue: { fontSize: 24, fontWeight: '800', color: theme.ink, marginTop: 4 },
  idSchool: { color: theme.muted, marginTop: 6, fontSize: 15 },
  activePill: { flexShrink: 0, backgroundColor: '#E8F8EF', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  activeText: { color: theme.success, fontWeight: '800', fontSize: 12 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.surface, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 18, marginBottom: 12 },
  menuText: { flex: 1, fontWeight: '700', color: theme.ink, fontSize: 16, lineHeight: 22 },
  logout: { marginTop: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingVertical: 14 },
  logoutText: { color: theme.danger, fontWeight: '800' },
});
