import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { DbPicker } from '../../component/DbPicker';
import { useAuth } from '../../context/AuthContext';
import { MapController } from '../../controllers/student/map';
import { parkingController } from '../../controllers/student/parking';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { CAMPUS_CENTER, CampusParkingLot, markerForZone, occupancyColor, occupancyLabel, occupancyLevel, zonePhoto } from '../../models/parking_zones';
import { isVipZoneName, VIP_STUDENT_LIMIT } from '../../rules/parkingFees';
import ParkSession from '../../screens/park';

export default function StudentMapScreen() {
  const { currentUser } = useAuth();
  const { zone: focusId, section } = useLocalSearchParams<{ zone?: string; section?: string }>();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const webViewRef = useRef<any>(null);
  const [zones, setZones] = useState<CampusParkingLot[]>([]);
  const [selectedZone, setSelectedZone] = useState<CampusParkingLot | null>(null);
  const [loading, setLoading] = useState(true);
  const [parkedZoneId, setParkedZoneId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [navTarget, setNavTarget] = useState<{ lat: number; lng: number; name: string } | null>(null);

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
  }, []);

  const loadParking = useCallback(async (id: string) => {
    try {
      const open = await parkingController.openSession(id);
      setParkedZoneId(open?.zone_id ?? null);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!studentId) return;
      void loadParking(studentId);
    }, [studentId, loadParking]),
  );

  useLiveRefresh(() => {
    loadZones();
    if (studentId) void loadParking(studentId);
  });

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

  const focusedId = useRef<string | null>(null);
  useEffect(() => {
    if (!focusId || zones.length === 0 || focusedId.current === focusId) return;
    const match = zones.find((item) => item.id === focusId);
    if (!match) return;
    focusedId.current = focusId;
    const timer = setTimeout(() => focusZone(match), 0);
    return () => clearTimeout(timer);
  }, [focusId, zones]);

  const openExternal = (url: string) => {
    Linking.openURL(url).catch((err) => console.error('Error opening navigation app:', err));
  };

  const handleNavigate = (lat: number, lng: number, name: string) => {
    setNavTarget({ lat, lng, name });
  };

  const chooseNav = (kind: 'google' | 'waze') => {
    if (!navTarget) return;
    const { lat, lng } = navTarget;
    setNavTarget(null);
    const url = kind === 'google'
      ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
      : `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;
    openExternal(url);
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

  if (section === 'park') return <ParkSession />;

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
          <Text style={styles.emptyTitle}>No zones yet</Text>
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
            <Pressable
              key={zone.id}
              style={({ pressed }) => [[styles.lotChip, selected && styles.lotChipActive], pressed ? { opacity: 0.7 } : null]}
              onPress={() => focusZone(zone)}
            >
              <Text style={[styles.lotChipArea, selected && styles.lotChipAreaActive]}>{zone.area}</Text>
              <Text style={[styles.lotChipName, selected && styles.lotChipNameActive]} numberOfLines={2}>
                {zone.zone_name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {selectedZone && (
        <BlurView intensity={80} tint="light" style={styles.cardOverlay}>
          <Pressable
            style={({ pressed }) => [styles.panelHandle, pressed ? { opacity: 0.7 } : null]}
            onPress={() => setPanelOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityLabel={panelOpen ? 'Collapse zone details' : 'Expand zone details'}
          >
            <View style={styles.handleBar} />
            <View style={styles.handleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.zoneArea}>{selectedZone.area}</Text>
                <Text style={styles.zoneTitle} numberOfLines={1}>{selectedZone.zone_name}</Text>
              </View>
              <Ionicons name={panelOpen ? 'chevron-down' : 'chevron-up'} size={22} color="#16324F" />
            </View>
          </Pressable>
          {panelOpen ? (
            <>
              <Image source={zonePhoto(selectedZone.id, selectedZone.photo_url)} style={styles.zonePhoto} contentFit="cover" />
              <View>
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
              <Pressable
                style={({ pressed }) => [styles.navButton, pressed ? { opacity: 0.7 } : null]}
                onPress={() => handleNavigate(selectedZone.latitude, selectedZone.longitude, selectedZone.zone_name)}
              >
                <Ionicons name="navigate" size={20} color="#FFFFFF" />
                <Text style={styles.navButtonText}>Navigate</Text>
              </Pressable>
            </>
          ) : (
            <Text style={styles.zoneSub}>
              {selectedZone.status === 'Under Maintenance' || selectedZone.status === 'Closed'
                ? selectedZone.status
                : `${selectedZone.availableSlot} / ${selectedZone.total_slots} spaces left`}
            </Text>
          )}
          {studentId ? (
            <Pressable
              style={({ pressed }) => [styles.secondaryButton, pressed ? { opacity: 0.7 } : null]}
              onPress={() => router.setParams({ section: 'park', zone: parkedZoneId || selectedZone.id })}
            >
              <Text style={styles.secondaryButtonText}>{parkedZoneId ? 'Parking session' : 'Register parking'}</Text>
            </Pressable>
          ) : null}
        </BlurView>
      )}

      <Modal visible={navTarget !== null} transparent animationType="slide" onRequestClose={() => setNavTarget(null)}>
        <Pressable style={styles.navBackdrop} onPress={() => setNavTarget(null)}>
          <Pressable style={styles.navSheet} onPress={() => undefined}>
            <View style={styles.handleBar} />
            <Text style={styles.navSheetTitle}>Navigate</Text>
            <Text style={styles.navSheetSub}>Open directions to {navTarget?.name}?</Text>
            <Pressable style={({ pressed }) => [styles.navOption, pressed ? { opacity: 0.7 } : null]} onPress={() => chooseNav('google')}>
              <Ionicons name="logo-google" size={18} color="#2E8AD4" />
              <Text style={styles.navOptionText}>Google Maps</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [styles.navOption, pressed ? { opacity: 0.7 } : null]} onPress={() => chooseNav('waze')}>
              <Ionicons name="navigate" size={18} color="#2E8AD4" />
              <Text style={styles.navOptionText}>Waze</Text>
            </Pressable>
            <Pressable style={({ pressed }) => [styles.navCancel, pressed ? { opacity: 0.7 } : null]} onPress={() => setNavTarget(null)}>
              <Text style={styles.navCancelText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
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
  zonePhoto: { width: '100%', height: 120, borderRadius: 12, backgroundColor: '#E7F4FC' },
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
  panelHandle: { gap: 8 },
  handleBar: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1' },
  handleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  secondaryButton: {
    backgroundColor: '#E2E8F0',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: { color: '#1E293B', fontWeight: '600', fontSize: 14 },
  navBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  navSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 8,
  },
  navSheetTitle: { fontSize: 18, fontWeight: '800', color: '#16324F', paddingHorizontal: 4 },
  navSheetSub: { fontSize: 13, color: '#64748B', paddingHorizontal: 4, marginBottom: 4 },
  navOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: '#F4F9FD',
  },
  navOptionText: { flex: 1, fontSize: 16, fontWeight: '700', color: '#16324F' },
  navCancel: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  navCancelText: { fontSize: 16, fontWeight: '700', color: '#64748B' },
});
