import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { BlurView } from 'expo-blur';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { DbPicker } from '../../component/DbPicker';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { MapController } from '../../controllers/MapController';
import { parkingController } from '../../controllers/parkingController';
import { CAMPUS_CENTER, CampusParkingLot, markerForZone, occupancyColor, occupancyLabel, occupancyLevel } from '../../models/parking_zones';
import { isVipZoneName, VIP_STUDENT_LIMIT } from '../../rules/parkingFees';
import { Vehicles } from '../../models/vehicles';
import { api } from '../../services/api';
import { confirmPaymentBiometric } from '../../services/biometric';

export default function StudentMapScreen() {
  const { currentUser } = useAuth();
  const { zone: focusId } = useLocalSearchParams<{ zone?: string }>();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const webViewRef = useRef<any>(null);
  const [zones, setZones] = useState<CampusParkingLot[]>([]);
  const [selectedZone, setSelectedZone] = useState<CampusParkingLot | null>(null);
  const [loading, setLoading] = useState(true);
  const [cars, setCars] = useState<Vehicles[]>([]);
  const [selectedCarId, setSelectedCarId] = useState('');
  const [balance, setBalance] = useState(0);
  const [parkedZoneId, setParkedZoneId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadZones = () => {
    return MapController.loadAllZonesWithAvailability()
      .then((data) => {
        setZones(data);
        setSelectedZone((current) => data.find((zone) => zone.id === current?.id) ?? data[0] ?? null);
      })
      .catch((error) => console.error(error));
  };

  useEffect(() => {
    loadZones().finally(() => setLoading(false));
    const timer = setInterval(loadZones, 15000);
    return () => clearInterval(timer);
  }, []);

  const loadParking = useCallback(async (id: string) => {
    try {
      const [vehicleRows, walletBalance, open] = await Promise.all([
        api.vehicles.getByUserId(id),
        parkingController.walletBalance(id),
        parkingController.openSession(id),
      ]);
      setCars(vehicleRows);
      setSelectedCarId((current) => current || vehicleRows[0]?.id || '');
      setBalance(walletBalance);
      setParkedZoneId(open?.zone_id ?? null);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useEffect(() => {
    if (!studentId) return;
    const timer = setTimeout(() => {
      void loadParking(studentId);
    }, 0);
    return () => clearTimeout(timer);
  }, [studentId, loadParking]);

  const focusZone = (zone: CampusParkingLot) => {
    setSelectedZone(zone);
    webViewRef.current?.injectJavaScript(`
      if (window.campusMap) {
        window.campusMap.setView([${zone.latitude}, ${zone.longitude}], 18);
        if (window.campusMarkers && window.campusMarkers[${JSON.stringify(zone.id)}]) {
          window.campusMarkers[${JSON.stringify(zone.id)}].openPopup();
        }
      }
      true;
    `);
  };

  useEffect(() => {
    if (!focusId || zones.length === 0) return;
    const match = zones.find((item) => item.id === focusId);
    if (!match) return;
    const timer = setTimeout(() => focusZone(match), 0);
    return () => clearTimeout(timer);
  }, [focusId, zones]);

  const openExternal = (url: string) => {
    Linking.openURL(url).catch((err) => console.error('Error opening navigation app:', err));
  };

  const handleNavigate = (lat: number, lng: number, name: string) => {
    Alert.alert('Navigate', `Open directions to ${name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Google Maps', onPress: () => openExternal(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`) },
      { text: 'Waze', onPress: () => openExternal(`https://waze.com/ul?ll=${lat},${lng}&navigate=yes`) },
    ]);
  };

  const leafletHTML = useMemo(() => {
    const mapZones = zones.map((zone) => {
      const marker = markerForZone(zone.status, zone.availableSlot, zone.total_slots);
      return {
        id: zone.id,
        name: zone.zone_name,
        area: zone.area,
        lat: zone.latitude,
        lng: zone.longitude,
        totalSlots: zone.total_slots,
        availableSlots: zone.availableSlot,
        color: marker.color,
        label: marker.label,
      };
    });

    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <style>
        body, html { margin: 0; padding: 0; height: 100%; width: 100%; }
        #map { height: 100%; width: 100%; }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        var map = L.map('map', { zoomControl: false }).setView([${CAMPUS_CENTER.latitude}, ${CAMPUS_CENTER.longitude}], 17);
        window.campusMap = map;
        window.campusMarkers = {};
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);
        var zones = ${JSON.stringify(mapZones)};
        var bounds = [];
        zones.forEach(function(zone) {
          var marker = L.circleMarker([zone.lat, zone.lng], {
            radius: 11,
            color: zone.color,
            fillColor: zone.color,
            fillOpacity: 0.85,
            weight: 2
          }).addTo(map);
          marker.bindPopup("<b>" + zone.name + "</b><br>" + zone.area + "<br>" + zone.label + "<br>" + zone.availableSlots + "/" + zone.totalSlots);
          marker.on('click', function() {
            window.ReactNativeWebView.postMessage(JSON.stringify(zone));
          });
          window.campusMarkers[zone.id] = marker;
          bounds.push([zone.lat, zone.lng]);
        });
        if (bounds.length > 1) {
          map.fitBounds(bounds, { padding: [40, 40] });
        }
      </script>
    </body>
    </html>
  `;
  }, [zones]);

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#2E8AD4" />
      </View>
    );
  }

  const selectedLevel = selectedZone
    ? occupancyLevel(selectedZone.availableSlot, selectedZone.total_slots)
    : 'unknown';

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: leafletHTML }}
        style={styles.map}
        onMessage={(event) => {
          try {
            const zone = JSON.parse(event.nativeEvent.data);
            const match = zones.find((item) => item.id === zone.id) ?? null;
            setSelectedZone(match);
          } catch (e) {
            console.error(e);
          }
        }}
      />

      {zones.length === 0 && (
        <View style={styles.emptyBanner}>
          <Text style={styles.emptyTitle}>No parking zones were returned</Text>
          <Text style={styles.emptyBody}>
            The rows are in Supabase, but the app key cannot read them without a select policy for parking_zones.
          </Text>
        </View>
      )}

      <View style={styles.zonePicker}>
        <DbPicker
          compact
          label="Parking zone"
          tint="#2E8AD4"
          ink="#16324F"
          field="#FFFFFF"
          value={selectedZone?.id || zones[0]?.id || ''}
          options={zones.map((zone) => ({ value: zone.id, label: zone.zone_name }))}
          onChange={(id) => {
            const zone = zones.find((item) => item.id === id);
            if (zone) focusZone(zone);
          }}
        />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.lotScroller}
        contentContainerStyle={styles.lotScrollerContent}
      >
        {zones.map((zone) => {
          const selected = selectedZone?.id === zone.id;
          return (
            <TouchableOpacity
              key={zone.id}
              style={[styles.lotChip, selected && styles.lotChipActive]}
              onPress={() => focusZone(zone)}
            >
              <Text style={[styles.lotChipArea, selected && styles.lotChipAreaActive]}>{zone.area}</Text>
              <Text style={[styles.lotChipName, selected && styles.lotChipNameActive]} numberOfLines={2}>
                {zone.zone_name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {selectedZone && (
        <BlurView intensity={80} tint="light" style={styles.cardOverlay}>
          <Image source={require('../../../assets/images/logo(horizontal).png')} style={styles.zonePhoto} contentFit="cover" />
          <View>
            <Text style={styles.zoneArea}>{selectedZone.area}</Text>
            <Text style={styles.zoneTitle}>{selectedZone.zone_name}</Text>
            {isVipZoneName(selectedZone.zone_name) ? (
              <Text style={styles.zoneSub}>VIP zone: {VIP_STUDENT_LIMIT} students with an active pass.</Text>
            ) : null}
            {selectedZone.status === 'Under Maintenance' || selectedZone.status === 'Closed' ? (
              <Text style={[styles.zoneSub, { color: '#64748B', fontWeight: '700' }]}>{selectedZone.status}</Text>
            ) : (
              <Text style={styles.zoneSub}>
                Spaces left:{' '}
                <Text style={{ color: occupancyColor(selectedLevel), fontWeight: '700' }}>
                  {`${selectedZone.availableSlot} / ${selectedZone.total_slots}`}
                </Text>
                {'  '}• {occupancyLabel(selectedLevel)}
              </Text>
            )}
          </View>
          <TouchableOpacity
            style={styles.navButton}
            onPress={() => handleNavigate(selectedZone.latitude, selectedZone.longitude, selectedZone.zone_name)}
          >
            <Ionicons name="navigate" size={20} color="#FFFFFF" />
            <Text style={styles.navButtonText}>Navigate</Text>
          </TouchableOpacity>
          {studentId && (
            <View style={styles.parkBox}>
              <Text style={styles.zoneSub}>
                Wallet RM {balance.toFixed(2)}. Pass holders pay RM {parkingController.fees.withPass.toFixed(2)}. Others pay RM {parkingController.fees.withoutPass.toFixed(2)}.
              </Text>
              {cars.length > 1 && !parkedZoneId && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {cars.map((car) => (
                    <TouchableOpacity key={car.id} style={[styles.plateChip, selectedCarId === car.id && styles.plateChipActive]} onPress={() => setSelectedCarId(car.id)}>
                      <Text style={[styles.plateChipText, selectedCarId === car.id && styles.plateChipTextActive]}>{car.plate_number}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
              <View style={styles.parkActions}>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  disabled={busy}
                  onPress={async () => {
                    showToast('Top up from the Wallet tab. The card number is only a check, then it is discarded.', 'info');
                  }}
                >
                  <Text style={styles.secondaryButtonText}>Top up in Wallet</Text>
                </TouchableOpacity>
                {parkedZoneId ? (
                  <TouchableOpacity
                    style={styles.navButton}
                    disabled={busy}
                    onPress={async () => {
                      try {
                        setBusy(true);
                        await confirmPaymentBiometric(studentId);
                        const result = await parkingController.exitParking(studentId);
                        showToast(`Parked session closed. RM ${result.fee.toFixed(2)} was taken from your wallet${result.discounted ? ' (pass rate)' : ''}.`);
                        await Promise.all([loadParking(studentId), loadZones()]);
                      } catch (error: any) {
                        showToast(error.message || 'Could not exit.', 'error');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Text style={styles.navButtonText}>Exit and pay</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.navButton}
                    disabled={busy}
                    onPress={async () => {
                      if (!selectedCarId) {
                        Alert.alert('Add a vehicle', 'Register a vehicle on Account before parking.', [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Open Account', onPress: () => router.push('/account') },
                        ]);
                        return;
                      }
                      try {
                        setBusy(true);
                        await parkingController.registerParking(studentId, selectedCarId, selectedZone.id);
                        showToast('Parking recorded. Pay from your wallet when you exit.');
                        await Promise.all([loadParking(studentId), loadZones()]);
                      } catch (error: any) {
                        showToast(error.message || 'Could not register parking.', 'error');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Text style={styles.navButtonText}>Register parking</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        </BlurView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F9FD' },
  emptyBanner: {
    position: 'absolute',
    top: 110,
    left: 20,
    right: 20,
    zIndex: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#92400E', marginBottom: 4 },
  emptyBody: { fontSize: 13, color: '#57534E', lineHeight: 18 },
  map: { flex: 1 },
  zonePicker: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    zIndex: 3,
  },
  zonePhoto: { width: '100%', height: 64, borderRadius: 12, backgroundColor: '#E7F4FC' },
  lotScroller: {
    position: 'absolute',
    top: 72,
    left: 0,
    right: 0,
    maxHeight: 88,
  },
  lotScrollerContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  lotChip: {
    width: 168,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  lotChipActive: {
    backgroundColor: '#2E8AD4',
    borderColor: '#2E8AD4',
  },
  lotChipArea: { fontSize: 11, fontWeight: '700', color: '#2E8AD4', marginBottom: 2 },
  lotChipAreaActive: { color: '#BFDBFE' },
  lotChipName: { fontSize: 13, fontWeight: '700', color: '#1E293B' },
  lotChipNameActive: { color: '#FFFFFF' },
  cardOverlay: {
    position: 'absolute',
    bottom: 112,
    left: 20,
    right: 20,
    borderRadius: 20,
    padding: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    gap: 12,
  },
  zoneArea: { fontSize: 12, fontWeight: '700', color: '#2E8AD4', marginBottom: 2 },
  zoneTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 4 },
  zoneDescription: { fontSize: 13, color: '#475569', lineHeight: 18, marginBottom: 8 },
  zoneSub: { fontSize: 13, color: '#64748B' },
  navButton: {
    flexDirection: 'row',
    backgroundColor: '#2E8AD4',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  navButtonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  parkBox: { gap: 8 },
  parkActions: { flexDirection: 'row', gap: 8 },
  secondaryButton: {
    flex: 1,
    backgroundColor: '#E2E8F0',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: { color: '#1E293B', fontWeight: '600', fontSize: 14 },
  plateChip: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 8,
  },
  plateChipActive: { backgroundColor: '#2E8AD4', borderColor: '#2E8AD4' },
  plateChipText: { color: '#1E293B', fontWeight: '700', fontSize: 12 },
  plateChipTextActive: { color: '#FFFFFF' },
});
