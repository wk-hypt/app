import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../../../lib/supabase';
import { BlueScene, SceneBody } from '../../component/Scene';
import { ScreenHeader } from '../../component/ScreenHeader';
import { useAuth } from '../../context/AuthContext';
import { homeController, HomeDashboardData } from '../../controllers/student/home';
import { MapController } from '../../controllers/student/map';
import { parkingController } from '../../controllers/student/parking';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { ParkingLog } from '../../models/parking_logs';
import { CampusParkingLot, markerForZone, zonePhoto } from '../../models/parking_zones';
import { studentTheme as theme } from '../../theme/palette';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function firstName(value?: string | null) {
  const raw = (value || 'Student').split('@')[0];
  const word = raw.split(/[.\s_]/).filter(Boolean)[0] || 'Student';
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function durationLabel(iso?: string | null) {
  if (!iso) return 'Just started';
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

export default function StudentHomeScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const { currentUser } = useAuth();
  const studentId = currentUser?.user_type === 'student' ? currentUser.student_id : null;
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dashboardData, setDashboardData] = useState<HomeDashboardData | null>(null);
  const [zones, setZones] = useState<CampusParkingLot[]>([]);
  const [openLog, setOpenLog] = useState<ParkingLog | null>(null);

  const fetchDashboard = useCallback(async () => {
    if (!studentId) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [data, lots, open] = await Promise.all([
        homeController.getDashboardData(studentId),
        MapController.loadAllZonesWithAvailability().catch(() => []),
        parkingController.openSession(studentId).catch(() => null),
      ]);
      setDashboardData(data);
      setZones(lots);
      setOpenLog(open);
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [studentId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchDashboard();
    }, 0);
    const channel = supabase
      .channel('campus-broadcasts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'broadcast_alerts' }, () => {
        void fetchDashboard();
      })
      .subscribe();
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [fetchDashboard]);

  useLiveRefresh(fetchDashboard);

  if (loading && !refreshing) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={theme.hero} />
      </View>
    );
  }

  const { student, activePass, cars, announcements } = dashboardData || {};
  if (section === 'notices') {
    const notices = announcements || [];
    return (
      <BlueScene>
        <SceneBody>
        <ScrollView contentContainerStyle={styles.broadcastPage} showsVerticalScrollIndicator={false}>
          <ScreenHeader onBack={() => router.setParams({ section: '' })} title="Broadcasts" subtitle="Campus notices" fallback="/home" tint={theme.hero} />
          {notices.length === 0 ? (
            <View style={styles.broadcastEmpty}>
              <View style={styles.broadcastIcon}><MaterialIcons name="campaign" color={theme.hero} size={22} /></View>
              <Text style={styles.broadcastEmptyTitle}>No notices yet.</Text>
              <Text style={styles.broadcastEmptyBody}>Messages from campus staff will show here, with the full text and the time they were sent.</Text>
            </View>
          ) : notices.map((notice) => (
            <View key={notice.id} style={styles.broadcastCard}>
              <View style={styles.broadcastHead}>
                <View style={styles.broadcastIcon}><MaterialIcons name="campaign" color={theme.hero} size={20} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.broadcastTitle}>{notice.title}</Text>
                  <Text style={styles.broadcastTime}>{notice.sentAt ? new Date(notice.sentAt).toLocaleString() : 'Campus notice'}</Text>
                </View>
              </View>
              <Text style={styles.broadcastBody}>{notice.body}</Text>
            </View>
          ))}
        </ScrollView>
        </SceneBody>
      </BlueScene>
    );
  }
  const plate = cars?.find((car) => car.id === openLog?.vehicle_id)?.plate_number
    || cars?.find((car) => car.id === activePass?.vehicle_id)?.plate_number
    || 'No plate';
  const zoneName = zones.find((zone) => zone.id === openLog?.zone_id)?.zone_name || 'Campus';
  const initial = firstName(student?.full_name).slice(0, 1);

  return (
    <View style={styles.page}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchDashboard(); }} tintColor={theme.hero} />}
      >
        <View style={styles.padded}>
        <View style={styles.topRow}>
          <View style={styles.brand}>
            <Image source={require('../../../assets/images/logo_park.png')} style={styles.logo} contentFit="cover" />
            <Text style={styles.brandText}>Campus Parking</Text>
          </View>
          <Pressable style={({ pressed }) => [styles.avatar, pressed ? { opacity: 0.7 } : null]} onPress={() => router.navigate('/account')}>
            <Text style={styles.avatarText}>{initial}</Text>
          </Pressable>
        </View>
        </View>

        <View style={styles.cityContainer}>
          <Image
            source={require('../../../assets/images/city_car.png')}
            style={styles.cityImage}
            contentFit="cover"
            contentPosition="center"
          />
          <View style={styles.columnLeft}>
            <Text style={styles.hello}>{greeting()}, {firstName(student?.full_name)}!</Text>
          </View>
        </View>

        <View style={styles.padded}>
        {(announcements || []).length > 0 ? (
          <Pressable onPress={() => router.setParams({ section: 'notices' })} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
          <LinearGradient colors={['#F97316', '#DC2626']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.alertCard}>
            <View style={styles.alertBadge}><Text style={styles.alertBadgeText}>ALERT</Text></View>
            <Text style={styles.alertTitle}>{announcements?.[0].title}</Text>
            <Text style={styles.alertBody}>{announcements?.[0].body}</Text>
            {(announcements || []).length > 1 ? (
              <Text style={styles.alertMore}>{(announcements || []).length - 1} more notice{(announcements || []).length > 2 ? 's' : ''}</Text>
            ) : null}
          </LinearGradient>
          </Pressable>
        ) : null}

        {(cars || []).length === 0 ? (
          <Pressable style={({ pressed }) => [styles.registerBanner, pressed ? { opacity: 0.7 } : null]} onPress={() => router.navigate({ pathname: '/account', params: { section: 'vehicle' } })}>
            <MaterialIcons name="directions-car" color={theme.hero} size={22} />
            <View style={{ flex: 1 }}>
              <Text style={styles.registerTitle}>Register your vehicle</Text>
              <Text style={styles.zoneMeta}>Add a plate and road tax.</Text>
            </View>
            <MaterialIcons name="chevron-right" color={theme.hero} size={20} />
          </Pressable>
        ) : null}

        <LinearGradient colors={['#1C91F8', '#1C91F8']} style={styles.heroCard}>
          <Image
            source={require('../../../assets/images/car_image.png')}
            style={styles.heroImage}
            contentFit="cover"
            contentPosition="right"
          />
          <LinearGradient
            colors={['#1C91F8', 'rgba(28,145,248,0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.heroFade}
            pointerEvents="none"
          />
          <View style={styles.heroCopy}>
            <Text style={styles.heroLabel}>{openLog ? 'Active Parking' : activePass ? 'Parking Pass' : 'No session yet'}</Text>
            <Text style={styles.heroPlate}>{openLog ? plate : activePass ? activePass.pass_type : 'Park when you arrive'}</Text>
            <Text style={styles.heroMeta}>
              {openLog
                ? `${zoneName}  ·  ${durationLabel(openLog.parked_at)}`
                : activePass
                  ? `${activePass.status}  ·  ${plate}`
                  : 'Register on the map after you park'}
            </Text>
            <Pressable
              style={({ pressed }) => [styles.heroButton, pressed ? { opacity: 0.7 } : null]}
              onPress={() => {
                if (openLog) router.navigate({ pathname: '/maps', params: { section: 'park', zone: openLog.zone_id } });
                else router.navigate('/pass');
              }}
            >
              <Text style={styles.heroButtonText}>{openLog ? 'Parking session' : 'View pass'}</Text>
            </Pressable>
          </View>
        </LinearGradient>

        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
        </View>
        <View style={styles.actions}>
          {[
            { label: 'Find\nParking', icon: 'place' as const, featured: false, onPress: () => router.navigate('/maps') },
            { label: 'Register\nVehicle', icon: 'directions-car' as const, featured: true, onPress: () => router.navigate({ pathname: '/account', params: { section: 'vehicle' } }) },
            { label: 'Top Up\nWallet', icon: 'account-balance-wallet' as const, featured: false, onPress: () => router.navigate({ pathname: '/wallet', params: { section: 'topup' } }) },
            { label: 'Scan &\nPay', icon: 'qr-code-scanner' as const, featured: false, onPress: () => router.navigate({ pathname: '/wallet', params: { section: 'pay' } }) },
            { label: 'Get\nPass', icon: 'confirmation-number' as const, featured: false, onPress: () => router.navigate({ pathname: '/pass', params: { section: 'apply' } }) },
          ].map((action) => (
            <Pressable key={action.label} style={({ pressed }) => [[styles.action, action.featured && styles.actionFeatured], pressed ? { opacity: 0.7 } : null]} onPress={action.onPress}>
              <View style={[styles.actionIcon, action.featured && styles.actionIconFeatured]}>
                <MaterialIcons name={action.icon} color={action.featured ? '#FFFFFF' : theme.hero} size={22} />
              </View>
              <Text style={[styles.actionLabel, action.featured && styles.actionLabelFeatured]}>{action.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Nearby Parking</Text>
          <Pressable onPress={() => router.navigate('/maps')} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
            <Text style={styles.link}>See All</Text>
          </Pressable>
        </View>
        {zones.slice(0, 3).map((zone) => {
          const marker = markerForZone(zone.status, zone.availableSlot, zone.total_slots);
          const closed = zone.status === 'Under Maintenance' || zone.status === 'Closed';
          const dot = closed ? '#64748B' : marker.color;
          return (
            <Pressable key={zone.id} style={({ pressed }) => [styles.zoneCard, pressed ? { opacity: 0.7 } : null]} onPress={() => router.navigate({ pathname: '/maps', params: { zone: zone.id } })}>
              <Image source={zonePhoto(zone.id, zone.photo_url)} style={styles.zonePhoto} contentFit="cover" />
              <View style={styles.zoneBody}>
                <Text style={styles.zoneName}>{zone.zone_name}</Text>
                <Text style={[styles.zoneMeta, closed ? { color: '#64748B' } : null]}>
                  {closed ? (
                    zone.status
                  ) : (
                    <>
                      <Text style={{ color: dot }}>{zone.availableSlot}</Text>
                      {` / ${zone.total_slots} available`}
                    </>
                  )}
                </Text>
              </View>
              <MaterialIcons name="chevron-right" color={theme.muted} size={18} />
            </Pressable>
          );
        })}
        {zones.length === 0 ? <Text style={styles.empty}>Zones appear here after they load.</Text> : null}

        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <Pressable onPress={() => router.setParams({ section: 'notices' })} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
            <Text style={styles.link}>See All</Text>
          </Pressable>
        </View>
        {(announcements || []).slice(0, 3).map((notice) => (
          <View key={notice.id} style={styles.notice}>
            <View style={styles.noticeIcon}>
              <MaterialIcons name="notifications" color={theme.hero} size={16} />
            </View>
            <View style={styles.zoneBody}>
              <Text style={styles.zoneName}>{notice.title}</Text>
              <Text style={styles.zoneMeta} numberOfLines={2}>{notice.body}</Text>
            </View>
          </View>
        ))}
        {!announcements?.length ? <Text style={styles.empty}>No notices yet.</Text> : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#EEF5FE' },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF5FE' },
  content: { paddingBottom: 150 },
  padded: { paddingHorizontal: 20 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, paddingTop: 8 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  logo: { width: 44, height: 44, borderRadius: 12 },
  brandText: { fontSize: 18, fontWeight: '800', color: theme.ink },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.hero, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontWeight: '800' },
  hello: { fontSize: 22, fontWeight: '800', color: theme.ink },
  helloSub: { marginTop: 4, color: theme.muted, fontSize: 14 },
  heroCard: { borderRadius: 22, marginBottom: 22, minHeight: 148, overflow: 'hidden', justifyContent: 'center' },
  heroImage: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '62%' },
  heroFade: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '72%' },
  heroCopy: { maxWidth: '68%', padding: 18 },
  heroLabel: { color: '#D6E9FF', fontSize: 13, fontWeight: '600' },
  heroPlate: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: 6 },
  heroMeta: { color: '#E7F2FF', marginTop: 6, fontSize: 13 },
  heroButton: { alignSelf: 'flex-start', marginTop: 14, backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  heroButtonText: { color: theme.heroDeep, fontWeight: '700' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 6 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: theme.ink },
  link: { color: theme.hero, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  action: { width: '31%', backgroundColor: theme.surface, borderRadius: 18, paddingVertical: 12, alignItems: 'center', boxShadow: '0 8px 18px rgba(47, 128, 237, 0.08)' },
  actionFeatured: { backgroundColor: '#1D4ED8' },
  actionIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  actionIconFeatured: { backgroundColor: 'rgba(255,255,255,0.18)' },
  actionLabel: { textAlign: 'center', color: theme.ink, fontSize: 11, fontWeight: '700', lineHeight: 14 },
  actionLabelFeatured: { color: '#FFFFFF' },
  alertCard: { borderRadius: 22, padding: 16, marginBottom: 16 },
  alertBadge: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 8 },
  alertBadgeText: { color: '#DC2626', fontWeight: '800', fontSize: 11, letterSpacing: 0.6 },
  alertTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  alertBody: { color: '#FFF7ED', marginTop: 6, lineHeight: 20 },
  alertMore: { color: '#FFFFFF', fontWeight: '700', marginTop: 10, fontSize: 12 },
  registerBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, marginBottom: 16, borderWidth: 1.5, borderColor: theme.hero },
  registerTitle: { fontWeight: '800', color: theme.ink, marginBottom: 2 },
  zonePhoto: { width: 88, height: 72, borderRadius: 12, backgroundColor: theme.soft },
  zoneCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface, borderRadius: 18, padding: 12, marginBottom: 10, gap: 12 },
  zoneIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  zoneBody: { flex: 1 },
  zoneName: { fontSize: 15, fontWeight: '700', color: theme.ink },
  zoneMeta: { marginTop: 2, color: theme.muted, fontSize: 12 },
  broadcastPage: { padding: 20, paddingBottom: 150 },
  broadcastCard: { backgroundColor: theme.surface, borderRadius: 22, padding: 16, marginBottom: 12 },
  broadcastHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  broadcastIcon: { width: 44, height: 44, borderRadius: 16, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' },
  broadcastTitle: { fontSize: 17, fontWeight: '800', color: theme.ink },
  broadcastTime: { marginTop: 2, color: theme.muted, fontSize: 12, fontWeight: '600' },
  broadcastBody: { marginTop: 14, color: theme.ink, fontSize: 15, lineHeight: 23 },
  broadcastEmpty: { backgroundColor: theme.surface, borderRadius: 22, padding: 22, alignItems: 'flex-start', gap: 8 },
  broadcastEmptyTitle: { fontSize: 17, fontWeight: '800', color: theme.ink },
  broadcastEmptyBody: { color: theme.muted, fontSize: 14, lineHeight: 21 },
  notice: { flexDirection: 'row', gap: 12, backgroundColor: theme.surface, borderRadius: 18, padding: 12, marginBottom: 10 },
  noticeIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: theme.soft, alignItems: 'center', justifyContent: 'center' },
  empty: { color: theme.muted, marginBottom: 12 },
  columnLeft: { paddingHorizontal: 20, position: 'absolute', top: 14, left: 20, width: '52%' },
  cityContainer: { marginRight: -40, marginLeft: -10, marginBottom: 16, aspectRatio: 779 / 335, overflow: 'hidden', backgroundColor: '#EEF5FE' },
  cityImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
});
