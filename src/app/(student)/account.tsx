import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Href, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { AccountController } from '../../controllers/AccountController';
import { passController } from '../../controllers/passController';
import { Notification } from '../../models/notifications';
import { ParkingLog } from '../../models/parking_logs';
import { ParkingPasses } from '../../models/parking_passes';
import { Transaction } from '../../models/transactions';
import { Vehicles } from '../../models/vehicles';
import { api } from '../../services/api';
import { styles } from '../../style/accountStyle';
import { studentTheme as theme } from '../../theme/palette';

function initialOf(value?: string | null) {
  const raw = (value || 'S').split('@')[0];
  return (raw.trim()[0] || 'S').toUpperCase();
}

export default function StudentAccountScreen() {
  const { currentUser, signOut, updateCurrentUser } = useAuth();
  const params = useLocalSearchParams<{ register?: string }>();
  const student = currentUser?.user_type === 'student' ? currentUser : null;
  const [fullName, setFullName] = useState(student?.full_name || '');
  const [program, setProgram] = useState(student?.programme || '');
  const [email, setEmail] = useState(student?.email || '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [cars, setCars] = useState<Vehicles[]>([]);
  const [passes, setPasses] = useState<ParkingPasses[]>([]);
  const [logs, setLogs] = useState<ParkingLog[]>([]);
  const [notices, setNotices] = useState<Notification[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [balance, setBalance] = useState(0);
  const [editing, setEditing] = useState(false);
  const [vehicleModal, setVehicleModal] = useState(false);
  const [editingCarId, setEditingCarId] = useState<string | null>(null);
  const [plateNumber, setPlateNumber] = useState('');
  const [carModel, setCarModel] = useState('');
  const [carColor, setCarColor] = useState('');
  const [roadTaxUri, setRoadTaxUri] = useState('');
  const [savingVehicle, setSavingVehicle] = useState(false);

  const loadCars = useCallback(async () => {
    if (!student?.student_id) return;
    try {
      const [data, history, wallet, notes] = await Promise.all([
        passController.getStudentPasses(student.student_id),
        api.parking_logs.getByStudent(student.student_id),
        api.wallets.getByStudent(student.student_id),
        api.notifications.getByStudent(student.student_id).catch(() => []),
      ]);
      setCars(data.cars);
      setPasses(data.passes);
      setLogs(history);
      setNotices(notes);
      setBalance(Number(wallet?.balance ?? 0));
      setTransactions(wallet ? await api.transactions.getByWallet(wallet.id) : []);
    } catch (error) {
      console.log(error);
    }
  }, [student]);

  const confirmDelete = (car: Vehicles) => {
    Alert.alert('Delete vehicle', `Remove ${car.plate_number}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await passController.deleteVehicle(car.id);
            loadCars();
            showToast(`${car.plate_number} was removed.`);
          } catch (error: any) {
            showToast(error.message || 'Could not delete the vehicle.', 'error');
          }
        },
      },
    ]);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCars();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadCars]);

  const openVehicle = useCallback((car?: Vehicles) => {
    setEditingCarId(car?.id ?? null);
    setPlateNumber(car?.plate_number ?? '');
    setCarModel(car?.car_model ?? '');
    setCarColor(car?.color ?? '');
    setRoadTaxUri(car?.road_tax_url ?? '');
    setVehicleModal(true);
  }, []);

  useEffect(() => {
    if (params.register !== '1') return;
    const timer = setTimeout(() => openVehicle(), 0);
    return () => clearTimeout(timer);
  }, [params.register, openVehicle]);

  const handleSave = async () => {
    if (!student?.student_id) return;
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
    }
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.profile}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initialOf(fullName)}</Text>
        </View>
        <Text style={styles.name}>{fullName || 'Student'}</Text>
        <Text style={styles.email}>{email || student?.student_id}</Text>
      </View>

      <View style={styles.idCard}>
        <View>
          <Text style={styles.idLabel}>Student ID</Text>
          <Text style={styles.idValue}>{student?.student_id || '—'}</Text>
          <Text style={styles.idSchool}>{program || 'TAR UMT'}</Text>
        </View>
        <View style={styles.activePill}>
          <Text style={styles.activeText}>Active</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.registerCard} onPress={() => openVehicle()}>
        <MaterialIcons name="directions-car" color="#FFFFFF" size={22} />
        <View style={{ flex: 1 }}>
          <Text style={styles.registerTitle}>Register a vehicle</Text>
          <Text style={styles.registerSub}>Plate, model, colour, and road tax. Required for a pass.</Text>
        </View>
      </TouchableOpacity>
      <Text style={styles.sectionTitle}>Vehicles</Text>
      {cars.length === 0 ? <Text style={styles.email}>No vehicles yet.</Text> : null}
      {cars.map((car) => (
        <View key={car.id} style={styles.vehicle}>
          {car.road_tax_url ? <Image source={{ uri: car.road_tax_url }} style={styles.taxThumb} /> : null}
          <View style={styles.vehicleBody}>
            <Text style={styles.vehiclePlate}>{car.plate_number}</Text>
            <Text style={styles.vehicleMeta}>{car.car_model}{car.color ? ` · ${car.color}` : ''}</Text>
          </View>
          <TouchableOpacity onPress={() => confirmDelete(car)} hitSlop={8}>
            <MaterialIcons name="delete-outline" color={theme.danger} size={22} />
          </TouchableOpacity>
        </View>
      ))}
      <Text style={styles.sectionTitle}>Passes</Text>
      {passes.length === 0 ? <Text style={styles.email}>No passes yet.</Text> : null}
      {passes.map((pass) => (
        <View key={pass.id} style={styles.menuRow}>
          <Text style={styles.menuText}>{pass.pass_type} · {pass.status}</Text>
        </View>
      ))}
      <Text style={styles.sectionTitle}>Notices</Text>
      {notices.length === 0 ? <Text style={styles.email}>No personal notices yet.</Text> : null}
      {notices.map((notice) => (
        <View key={notice.id} style={styles.menuRow}>
          <Text style={styles.menuText}>{notice.title}</Text>
          <TouchableOpacity
            onPress={() => {
              Alert.alert('Delete notice', notice.title, [
                { text: 'Back', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await api.notifications.remove(notice.id);
                      loadCars();
                      showToast('Notice removed.');
                    } catch (error: any) {
                      showToast(error.message || 'Could not delete the notice.', 'error');
                    }
                  },
                },
              ]);
            }}
          >
            <Text style={styles.link}>Delete</Text>
          </TouchableOpacity>
        </View>
      ))}
      <Text style={styles.sectionTitle}>Parking history</Text>
      {logs.length === 0 ? <Text style={styles.email}>No parking records yet.</Text> : null}
      {logs.map((log) => (
        <View key={log.id} style={styles.menuRow}>
          <Text style={styles.menuText}>{log.status} · {log.parked_at?.slice(0, 16).replace('T', ' ')}</Text>
        </View>
      ))}
      <Text style={styles.sectionTitle}>Wallet</Text>
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Balance</Text>
        <Text style={styles.balanceValue}>RM {balance.toFixed(2)}</Text>
      </View>
      {transactions.length === 0 ? <Text style={styles.email}>No top-ups or payments yet.</Text> : null}
      {transactions.map((row) => (
        <View key={row.id} style={styles.menuRow}>
          <Text style={styles.menuText}>{row.type === 'topup' ? 'Top up' : row.type.replace('_', ' ')} · RM {Number(row.amount).toFixed(2)}</Text>
          <Text style={styles.email}>{row.created_at?.slice(0, 10)}</Text>
        </View>
      ))}

      <TouchableOpacity onPress={() => setEditing((open) => !open)}>
        <Text style={styles.link}>{editing ? 'Hide editing' : 'Edit profile and vehicles'}</Text>
      </TouchableOpacity>
      {editing ? (
      <>
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>My Vehicles</Text>
        <TouchableOpacity onPress={() => openVehicle()}>
          <Text style={styles.link}>+ Add Vehicle</Text>
        </TouchableOpacity>
      </View>
      {cars.map((car) => (
        <View key={car.id} style={styles.vehicle}>
          <TouchableOpacity style={styles.vehicleMain} onPress={() => openVehicle(car)}>
            {car.road_tax_url ? (
              <Image source={{ uri: car.road_tax_url }} style={styles.taxThumb} />
            ) : (
              <View style={styles.vehicleIcon}>
                <MaterialIcons name="directions-car" color={theme.hero} size={18} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.vehiclePlate}>{car.plate_number}</Text>
              <Text style={styles.vehicleMeta}>{car.car_model}{car.color ? ` · ${car.color}` : ''}</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => confirmDelete(car)} hitSlop={8}>
            <MaterialIcons name="delete-outline" color={theme.danger} size={22} />
          </TouchableOpacity>
        </View>
      ))}

      <Text style={styles.sectionTitle}>Profile</Text>
      <View style={styles.form}>
        <Text style={styles.fieldLabel}>Full name</Text>
        <TextInput value={fullName} onChangeText={setFullName} style={styles.input} />
        <Text style={styles.fieldLabel}>Programme</Text>
        <TextInput value={program} onChangeText={setProgram} placeholder="Programme" placeholderTextColor={theme.muted} style={styles.input} />
        <Text style={styles.fieldLabel}>Email</Text>
        <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" style={styles.input} />
        <Text style={styles.fieldLabel}>New password</Text>
        <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="Leave blank to keep" placeholderTextColor={theme.muted} style={styles.input} />
        <TouchableOpacity style={styles.save} onPress={handleSave} disabled={saving}>
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Update profile'}</Text>
        </TouchableOpacity>
      </View>
      </>
      ) : null}

      <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/history' as Href)}>
        <MaterialIcons name="history" color={theme.hero} size={18} />
        <Text style={styles.menuText}>Parking history</Text>
        <MaterialIcons name="chevron-right" color={theme.muted} size={18} />
      </TouchableOpacity>
      <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/wallet')}>
        <MaterialIcons name="credit-card" color={theme.hero} size={18} />
        <Text style={styles.menuText}>Wallet</Text>
        <MaterialIcons name="chevron-right" color={theme.muted} size={18} />
      </TouchableOpacity>

      <TouchableOpacity style={styles.logout} onPress={() => AccountController.confirmSignOut(signOut)}>
        <MaterialIcons name="logout" color={theme.danger} size={18} />
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>

      <Modal visible={vehicleModal} transparent animationType="slide" onRequestClose={() => setVehicleModal(false)}>
        <View style={styles.backdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>{editingCarId ? 'Update vehicle' : 'Add vehicle'}</Text>
            <TextInput placeholder="Plate number" placeholderTextColor={theme.muted} value={plateNumber} onChangeText={setPlateNumber} autoCapitalize="characters" style={styles.input} />
            <TextInput placeholder="Model" placeholderTextColor={theme.muted} value={carModel} onChangeText={setCarModel} style={styles.input} />
            <TextInput placeholder="Color" placeholderTextColor={theme.muted} value={carColor} onChangeText={setCarColor} style={styles.input} />
            {roadTaxUri ? <Image source={{ uri: roadTaxUri }} style={styles.taxPhoto} /> : null}
            <TouchableOpacity
              onPress={async () => {
                const result = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ImagePicker.MediaTypeOptions.Images,
                  allowsEditing: true,
                  quality: 0.7,
                });
                if (!result.canceled && result.assets[0]?.uri) setRoadTaxUri(result.assets[0].uri);
              }}
            >
              <Text style={styles.link}>{roadTaxUri ? 'Change road tax photo' : 'Upload road tax photo'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.save}
              disabled={savingVehicle}
              onPress={async () => {
                if (!student?.student_id || !plateNumber.trim() || !carModel.trim() || !carColor.trim() || !roadTaxUri.trim()) {
                  Alert.alert('Missing details', 'Please fill in plate, model, color, and a road tax photo.');
                  return;
                }
                try {
                  setSavingVehicle(true);
                  let taxUrl = roadTaxUri;
                  if (roadTaxUri && !roadTaxUri.startsWith('http')) {
                    taxUrl = await passController.uploadRoadTax(student.student_id, roadTaxUri);
                  }
                  if (editingCarId) {
                    await passController.updateVehicle(editingCarId, plateNumber, carModel, carColor, taxUrl);
                  } else {
                    await passController.registerVehicle(student.student_id, plateNumber, carModel, carColor, taxUrl);
                  }
                  setVehicleModal(false);
                  loadCars();
                  showToast(editingCarId ? 'Vehicle updated.' : 'Vehicle saved.');
                } catch (error: any) {
                  Alert.alert('Could not save vehicle', error.message || 'Please try again.');
                } finally {
                  setSavingVehicle(false);
                }
              }}
            >
              <Text style={styles.saveText}>{savingVehicle ? 'Saving...' : 'Save vehicle'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setVehicleModal(false)}>
              <Text style={styles.link}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
