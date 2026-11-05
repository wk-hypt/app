import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, RefreshControl, SafeAreaView, ScrollView, StatusBar, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { passController } from '../../controllers/passController';
import { homeController, HomeDashboardData } from '../../controllers/stuHomeController';
import { styles } from '../../styles/homeStyle';

export default function StudentHomeScreen() {
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dashboardData, setDashboardData] = useState<HomeDashboardData | null>(null);
  const [vehicleModal, setVehicleModal] = useState(false);
  const [editingCarId, setEditingCarId] = useState<string | null>(null);
  const [plateNumber, setPlateNumber] = useState('');
  const [carModel, setCarModel] = useState('');
  const [carColor, setCarColor] = useState('');
  const [roadTaxUri, setRoadTaxUri] = useState('');
  const [savingVehicle, setSavingVehicle] = useState(false);

  const fetchDashboard = useCallback(async () => {
    if (!studentId) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const data = await homeController.getDashboardData(studentId);
      setDashboardData(data);
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [studentId]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboard();
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#6244BB" />
        <Text style={styles.loaderText}>Loading Parking Portal...</Text>
      </View>
    );
  }

  const { student, activePass, cars, announcements } = dashboardData || {};

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content"/>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#6244BB"
            colors={['#6244BB']}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.welcomeSubtitle}>Welcome Back,</Text>
            <Text style={styles.welcomeTitle}>{student?.full_name || 'Student'}</Text>
            {student?.program ? (
              <Text style={styles.programText}>{student.program}</Text>
            ) : null}
          </View>
          <TouchableOpacity
            style={styles.profileBadge}
            activeOpacity={0.8}
            onPress={() => router.push('/account')}
          >
            <Text style={styles.profileBadgeText}>
              {student?.student_id ? student.student_id.slice(-4).toUpperCase() : 'STU'}
            </Text>
          </TouchableOpacity>
        </View>

        {announcements && announcements.length > 0 && (
          <View style={styles.bannerCard}>
            {announcements[0].image_url ? (
              <Image
                source={{ uri: announcements[0].image_url }}
                style={styles.bannerImage}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.bannerPlaceholder}>
                <Text style={styles.bannerPlaceholderIcon}>📢</Text>
              </View>
            )}
            <View style={styles.bannerContent}>
              <View style={styles.tagBadge}>
                <Text style={styles.tagBadgeText}>ANNOUNCEMENT</Text>
              </View>
              <Text style={styles.bannerTitle}>{announcements[0].title}</Text>
              <Text style={styles.bannerMessage} numberOfLines={2}>
                {announcements[0].message}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Parking Pass</Text>
          <TouchableOpacity activeOpacity={0.7} onPress={() => router.push('/pass')}>
            <Text style={styles.linkText}>View Pass</Text>
          </TouchableOpacity>
        </View>

        {activePass ? (
          <View
            style={[
              styles.passCard,
              activePass.status === 'Active'
                ? styles.passActiveBorder
                : styles.passPendingBorder,
            ]}
          >
            <View style={styles.passHeader}>
              <View>
                <Text style={styles.passType}>{activePass.pass_type}</Text>
                <Text style={styles.passPlate}>
                  Vehicle Plate: <Text style={styles.boldText}>{activePass.plate_number}</Text>
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor:
                      activePass.status === 'Active' ? '#E8F5E9' : '#FFF3E0',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    {
                      color:
                        activePass.status === 'Active' ? '#2E7D32' : '#E65100',
                    },
                  ]}
                >
                  {activePass.status}
                </Text>
              </View>
            </View>

            <View style={styles.passDivider} />

            <View style={styles.passFooter}>
              <Text style={styles.passDateLabel}>Valid Period:</Text>
              <Text style={styles.passDateValue}>
                {activePass.start_date} ~ {activePass.end_date}
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🎫</Text>
            <Text style={styles.emptyTitle}>No Active Parking Pass</Text>
            <Text style={styles.emptySubtitle}>
              Apply for a seasonal or daily parking pass to park on campus.
            </Text>
            <TouchableOpacity
              style={styles.actionButton}
              activeOpacity={0.8}
              onPress={() => router.push('/pass')}
            >
              <Text style={styles.actionButtonText}>Apply Pass</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Registered Vehicles</Text>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              setEditingCarId(null);
              setPlateNumber('');
              setCarModel('');
              setCarColor('');
              setRoadTaxUri('');
              setVehicleModal(true);
            }}
          >
            <Text style={styles.linkText}>+ Add Vehicle</Text>
          </TouchableOpacity>
        </View>

        {cars && cars.length > 0 ? (
          cars.map((car) => (
            <View key={car.id} style={styles.carCard}>
              <View style={styles.carIconContainer}>
                <Text style={styles.carIcon}>🚗</Text>
              </View>
              <View style={styles.carInfo}>
                <Text style={styles.carPlate}>{car.plate_number}</Text>
                <Text style={styles.carModel}>
                  {car.car_model} {car.color ? `• ${car.color}` : ''}
                  {car.road_tax_url ? ' • Road tax on file' : ''}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.carBadge}
                onPress={() => {
                  setEditingCarId(car.id);
                  setPlateNumber(car.plate_number);
                  setCarModel(car.car_model);
                  setCarColor(car.color || '');
                  setRoadTaxUri(car.road_tax_url || '');
                  setVehicleModal(true);
                }}
              >
                <Text style={styles.carBadgeText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  Alert.alert('Delete vehicle', `Remove ${car.plate_number}?`, [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: async () => {
                        try {
                          await passController.deleteVehicle(car.id);
                          fetchDashboard();
                        } catch (error: any) {
                          Alert.alert('Could not delete', error.message || 'Please try again.');
                        }
                      },
                    },
                  ]);
                }}
              >
                <Text style={[styles.carBadgeText, { color: '#DC2626' }]}>Delete</Text>
              </TouchableOpacity>
            </View>
          ))
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🚘</Text>
            <Text style={styles.emptyTitle}>No Vehicles Registered</Text>
            <Text style={styles.emptySubtitle}>
              Register your vehicle plate to link your active pass.
            </Text>
          </View>
        )}
      </ScrollView>

      <Modal visible={vehicleModal} transparent animationType="slide" onRequestClose={() => setVehicleModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.emptyTitle}>{editingCarId ? 'Update Vehicle' : 'Register Vehicle'}</Text>
            <TextInput
              placeholder="Plate number"
              value={plateNumber}
              onChangeText={setPlateNumber}
              autoCapitalize="characters"
              style={styles.modalInput}
            />
            <TextInput
              placeholder="Model"
              value={carModel}
              onChangeText={setCarModel}
              style={styles.modalInput}
            />
            <TextInput
              placeholder="Color"
              value={carColor}
              onChangeText={setCarColor}
              style={styles.modalInput}
            />
            {roadTaxUri ? (
              <Image source={{ uri: roadTaxUri }} style={{ width: '100%', height: 120, borderRadius: 10 }} />
            ) : null}
            <TouchableOpacity
              onPress={async () => {
                const result = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ImagePicker.MediaTypeOptions.Images,
                  allowsEditing: true,
                  quality: 0.7,
                });
                if (!result.canceled && result.assets[0]?.uri) {
                  setRoadTaxUri(result.assets[0].uri);
                }
              }}
            >
              <Text style={styles.linkText}>{roadTaxUri ? 'Change road tax photo' : 'Upload road tax photo'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              disabled={savingVehicle}
              onPress={async () => {
                if (!studentId || !plateNumber.trim() || !carModel.trim() || !carColor.trim()) {
                  Alert.alert('Missing details', 'Please fill in plate, model, and color.');
                  return;
                }
                try {
                  setSavingVehicle(true);
                  let taxUrl = roadTaxUri;
                  if (roadTaxUri && !roadTaxUri.startsWith('http')) {
                    taxUrl = await passController.uploadRoadTax(studentId, roadTaxUri);
                  }
                  if (editingCarId) {
                    await passController.updateVehicle(editingCarId, plateNumber, carModel, carColor, taxUrl);
                  } else {
                    await passController.registerVehicle(studentId, plateNumber, carModel, carColor, taxUrl);
                  }
                  setVehicleModal(false);
                  setEditingCarId(null);
                  setPlateNumber('');
                  setCarModel('');
                  setCarColor('');
                  setRoadTaxUri('');
                  fetchDashboard();
                } catch (error: any) {
                  Alert.alert('Could not save vehicle', error.message || 'Please try again.');
                } finally {
                  setSavingVehicle(false);
                }
              }}
            >
              <Text style={styles.actionButtonText}>
                {savingVehicle ? 'Saving...' : editingCarId ? 'Update Vehicle' : 'Save Vehicle'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setVehicleModal(false)}>
              <Text style={styles.linkText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
