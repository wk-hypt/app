import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { Alert, InputAccessoryView, Keyboard, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, Pressable, View } from 'react-native';
import { ScreenHeader } from '../component/ScreenHeader';
import { ThemedDatePicker } from '../component/ThemedDatePicker';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { zoneController, ZoneOccupancy } from '../controllers/staff/zone';
import { ZONE_STATUSES } from '../models/parking_zones';
import { ZoneHold } from '../models/zone_holds';
import { clip, fieldMax, limitError } from '../rules/fields';
import { dateKey, dayIsClosed, dayLabel, heldOnDay, todayKey } from '../rules/zoneHolds';
import { staffTheme as theme } from '../theme/palette';
import { useLayout } from '../theme/useLayout';

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function parseDateKey(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return startOfDay(new Date());
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function ZoneDetail() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [zone, setZone] = useState<ZoneOccupancy | null>(null);
  const [name, setName] = useState('');
  const [slots, setSlots] = useState('');
  const [status, setStatus] = useState('Open');
  const [eventTitle, setEventTitle] = useState('');
  const [eventStart, setEventStart] = useState(() => todayKey());
  const [eventEnd, setEventEnd] = useState(() => todayKey());
  const [eventQty, setEventQty] = useState('');
  const [holds, setHolds] = useState<ZoneHold[]>([]);
  const [month, setMonth] = useState(() => startOfDay(new Date()));
  const [picking, setPicking] = useState<'start' | 'end' | null>(null);
  const [draft, setDraft] = useState<Date | null>(null);
  const layout = useLayout();
  const [photoUri, setPhotoUri] = useState('');
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string | null>(null);
  const seeded = useRef(false);

  const load = useCallback(async () => {
    const [overview, zoneHolds] = await Promise.all([
      zoneController.overview(),
      id ? zoneController.holds(id) : Promise.resolve([]),
    ]);
    const found = overview.find((item) => item.id === id) || null;
    setZone(found);
    setHolds(zoneHolds);
    if (found && !seeded.current) {
      setName(found.name);
      setSlots(String(found.totalSlots));
      setStatus(ZONE_STATUSES.includes(found.status as (typeof ZONE_STATUSES)[number]) ? found.status : 'Open');
      setPhotoUri(found.photoUrl || '');
      setPhotoBase64(null);
      setPhotoMime(null);
      seeded.current = true;
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => { void load().catch(() => showToast('Could not load this zone.', 'error')); }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  useLiveRefresh(() => load().catch(() => undefined));

  const save = async () => {
    if (!zone) return;
    const problem = limitError('count', slots);
    if (problem) {
      showToast(problem, 'error');
      return;
    }
    try {
      await zoneController.update(zone.id, {
        zone_name: name,
        total_slots: Number(slots),
        status,
        photo: photoUri ? { uri: photoUri, base64: photoBase64, mimeType: photoMime } : undefined,
      }, staffId);
      showToast('Zone details updated.');
      await load();
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Could not update the zone.', 'error');
    }
  };

  const adjust = async (delta: number) => {
    if (!zone) return;
    try {
      await zoneController.adjustOccupancy(zone, delta, staffId);
      await load();
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Cannot update the slot count.', 'error');
    }
  };

  const chooseDay = (key: string) => {
    if (!zone) return;
    if (key < todayKey()) {
      showToast('Choose today or a later date.', 'error');
      return;
    }
    if (dayIsClosed(heldOnDay(holds, zone.id, key), zone.totalSlots)) {
      showToast(`${dayLabel(key)} is closed.`, 'error');
      return;
    }
    if (!eventStart || key < eventStart) {
      setEventStart(key);
      if (!eventEnd || eventEnd < key) setEventEnd(key);
      return;
    }
    setEventEnd(key);
  };

  const commitDraft = () => {
    if (!draft || !zone) {
      setPicking(null);
      return;
    }
    const key = dateKey(draft);
    if (dayIsClosed(heldOnDay(holds, zone.id, key), zone.totalSlots)) {
      showToast(`${dayLabel(key)} is closed.`, 'error');
      return;
    }
    if (picking === 'end') setEventEnd(key);
    else {
      setEventStart(key);
      if (eventEnd && eventEnd < key) setEventEnd(key);
    }
    setPicking(null);
  };

  const hold = async () => {
    if (!zone) return;
    const problem = limitError('date', eventStart) || limitError('date', eventEnd) || limitError('count', eventQty);
    if (problem) {
      showToast(problem, 'error');
      return;
    }
    try {
      await zoneController.holdSlots(staffId, zone.id, eventTitle, eventStart, eventEnd, Number(eventQty));
      setEventTitle('');
      showToast('Slots held.');
      await load();
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Could not hold the slots.', 'error');
    }
  };

  const remove = () => {
    if (!zone) return;
    Alert.alert('Delete zone', `Remove ${zone.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await zoneController.remove(zone.id, staffId);
            showToast(`${zone.name} was removed.`);
            router.setParams({ section: '', id: '' });
          } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : 'Could not delete the zone.', 'error');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <ScreenHeader onBack={() => router.setParams({ section: '', id: '' })} title={zone?.name || 'Zone'} fallback="/slot" />
      {zone ? (
        <>
          <View style={styles.summaryRow}>
            <View style={styles.summary}><Text style={[styles.value, dayIsClosed(zone.heldSlots, zone.totalSlots) && styles.closedValue]} numberOfLines={1}>{dayIsClosed(zone.heldSlots, zone.totalSlots) ? 'Closed' : zone.availableSlots}</Text><Text style={styles.caption}>{dayIsClosed(zone.heldSlots, zone.totalSlots) ? 'Today' : 'Available'}</Text></View>
            <View style={styles.summary}><Text style={styles.value}>{zone.occupiedSlots + zone.heldSlots}</Text><Text style={styles.caption}>Occupied</Text></View>
            <View style={styles.summary}><Text style={styles.value}>{zone.totalSlots}</Text><Text style={styles.caption}>Capacity</Text></View>
          </View>
          {zone.heldSlots > 0 ? <Text style={styles.caption}>{zone.heldSlots} slots are held for an event today.</Text> : null}
          <Text style={styles.section}>Update this zone</Text>
          {photoUri ? <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" /> : null}
          <Pressable onPress={async () => {
            const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.7, base64: true });
            const asset = result.canceled ? null : result.assets[0];
            if (asset?.uri && asset.base64) {
              setPhotoUri(asset.uri);
              setPhotoBase64(asset.base64);
              setPhotoMime(asset.mimeType ?? null);
            }
          }} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
            <Text style={styles.link}>{photoUri ? 'Change zone photo' : 'Upload zone photo'}</Text>
          </Pressable>
          <TextInput value={name} onChangeText={setName} placeholder="Zone name" placeholderTextColor={theme.muted} style={styles.input} />
          <TextInput value={slots} onChangeText={(text) => setSlots(clip('count', text))} maxLength={fieldMax('count')} placeholder="Total capacity" placeholderTextColor={theme.muted} keyboardType="number-pad" inputAccessoryViewID="zone-edit-pad" style={styles.input} />
          <View style={styles.chips}>
            {ZONE_STATUSES.map((item) => (
              <Pressable key={item} style={({ pressed }) => [[styles.chip, status === item && styles.chipOn], pressed ? { opacity: 0.7 } : null]} onPress={() => setStatus(item)}>
                <Text style={[styles.chipText, status === item && styles.chipTextOn]}>{item}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={save}><Text style={styles.primaryText}>Save zone details</Text></Pressable>
          <View style={styles.counterRow}>
            <Text style={styles.caption}>Occupied</Text>
            <View style={styles.counter}>
              <Pressable style={({ pressed }) => [styles.counterBtn, pressed ? { opacity: 0.7 } : null]} onPress={() => adjust(-1)}><Ionicons name="remove" size={16} color={theme.ink} /></Pressable>
              <Text style={styles.rowTitle}>{zone.occupiedSlots}</Text>
              <Pressable style={({ pressed }) => [styles.counterBtn, pressed ? { opacity: 0.7 } : null]} onPress={() => adjust(1)}><Ionicons name="add" size={16} color={theme.ink} /></Pressable>
            </View>
          </View>
          <Text style={styles.section}>Hold slots for an event</Text>
          <HoldCalendar month={month} capacity={zone.totalSlots} zoneId={zone.id} holds={holds} start={eventStart} end={eventEnd} onShift={(delta) => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1))} onPick={chooseDay} />
          <Text style={styles.eventLabel}>Event information</Text>
          <TextInput value={eventTitle} onChangeText={setEventTitle} placeholder="Event title" placeholderTextColor={theme.muted} style={styles.input} />
          <Pressable style={({ pressed }) => [styles.dateField, pressed ? { opacity: 0.7 } : null]} onPress={() => { setDraft(parseDateKey(eventStart)); setPicking('start'); }}>
            <Ionicons name="calendar-outline" size={18} color={theme.accent} />
            <Text style={styles.dateText}>{eventStart || 'Choose start date'}</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.dateField, pressed ? { opacity: 0.7 } : null]} onPress={() => { setDraft(parseDateKey(eventEnd)); setPicking('end'); }}>
            <Ionicons name="calendar-outline" size={18} color={theme.accent} />
            <Text style={styles.dateText}>{eventEnd || 'Choose end date'}</Text>
          </Pressable>
          <TextInput value={eventQty} onChangeText={(text) => setEventQty(clip('count', text))} maxLength={fieldMax('count')} placeholder="Number of slots" placeholderTextColor={theme.muted} keyboardType="number-pad" inputAccessoryViewID="zone-edit-pad" style={styles.input} />
          <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={hold}><Text style={styles.primaryText}>Hold slots</Text></Pressable>
          <Pressable onPress={remove} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}><Text style={styles.danger}>Delete zone</Text></Pressable>
          {Platform.OS === 'ios' ? (
            <InputAccessoryView nativeID="zone-edit-pad">
              <View style={styles.accessory}>
                <Pressable onPress={() => Keyboard.dismiss()} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
                  <Text style={styles.accessoryText}>Done</Text>
                </Pressable>
              </View>
            </InputAccessoryView>
          ) : null}
        </>
      ) : <Text style={styles.caption}>This zone is no longer listed.</Text>}
      <Modal visible={picking !== null} transparent animationType="fade" onRequestClose={() => setPicking(null)}>
        <View style={[styles.backdrop, (layout.tablet || layout.landscape) && styles.backdropCenter]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPicking(null)} />
          <View style={[styles.sheet, (layout.tablet || layout.landscape) && styles.sheetWide]}>
            <Text style={styles.section}>{picking === 'end' ? 'End date' : 'Start date'}</Text>
            {draft ? (
              <ThemedDatePicker
                mode="date"
                value={draft}
                minimumDate={picking === 'end' && eventStart ? parseDateKey(eventStart) : startOfDay(new Date())}
                onChange={(date) => setDraft(startOfDay(date))}
              />
            ) : null}
            <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={commitDraft}>
              <Text style={styles.primaryText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function monthCells(anchor: Date) {
  const year = anchor.getFullYear();
  const monthIndex = anchor.getMonth();
  const pad = new Date(year, monthIndex, 1).getDay();
  const count = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (string | null)[] = [];
  for (let index = 0; index < pad; index += 1) cells.push(null);
  for (let day = 1; day <= count; day += 1) cells.push(dateKey(new Date(year, monthIndex, day)));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function HoldCalendar({ month, capacity, zoneId, holds, start, end, onShift, onPick }: {
  month: Date;
  capacity: number;
  zoneId: string;
  holds: ZoneHold[];
  start: string;
  end: string;
  onShift: (delta: number) => void;
  onPick: (day: string) => void;
}) {
  const today = todayKey();
  const weeks: (string | null)[][] = [];
  const cells = monthCells(month);
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  return (
    <View style={styles.calendar}>
      <View style={styles.monthRow}>
        <Pressable style={({ pressed }) => [styles.counterBtn, pressed ? { opacity: 0.7 } : null]} onPress={() => onShift(-1)}><Ionicons name="chevron-back" size={16} color={theme.ink} /></Pressable>
        <Text style={styles.rowTitle}>{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</Text>
        <Pressable style={({ pressed }) => [styles.counterBtn, pressed ? { opacity: 0.7 } : null]} onPress={() => onShift(1)}><Ionicons name="chevron-forward" size={16} color={theme.ink} /></Pressable>
      </View>
      <View style={styles.weekRow}>
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((label) => <Text key={label} style={styles.weekday}>{label}</Text>)}
      </View>
      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} style={styles.weekRow}>
          {week.map((day, dayIndex) => {
            if (!day) return <View key={`${weekIndex}-${dayIndex}`} style={styles.dayCell} />;
            const held = heldOnDay(holds, zoneId, day);
            const closed = dayIsClosed(held, capacity);
            const chosen = Boolean(start && end && start <= day && day <= end);
            const past = day < today;
            return (
              <Pressable key={day} style={({ pressed }) => [styles.dayCell, chosen && styles.dayChosen, closed && styles.dayClosed, pressed ? { opacity: 0.7 } : null]} onPress={() => onPick(day)}>
                <Text style={[styles.dayNum, past && styles.dayPast, chosen && styles.dayChosenText]}>{Number(day.slice(8))}</Text>
                <Text style={[styles.dayMeta, closed && styles.dayClosedText, past && styles.dayPast]} numberOfLines={1}>{closed ? 'Closed' : capacity - held}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <Text style={styles.legend}>Numbers are slots still open. Closed days cannot be booked.</Text>
    </View>
  );
}

export default function ZoneScreen() {
  return <ZoneDetail />;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 150 },
  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  summary: { flex: 1, backgroundColor: theme.surface, borderRadius: 16, padding: 12, alignItems: 'center' },
  value: { fontSize: 22, fontWeight: '800', color: theme.ink },
  closedValue: { fontSize: 16, color: '#DC2626' },
  caption: { color: theme.muted, fontSize: 12, marginBottom: 8 },
  section: { fontSize: 17, fontWeight: '800', color: theme.ink, marginTop: 8, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: theme.surface, borderRadius: 16, padding: 12, marginBottom: 8 },
  rowTitle: { fontWeight: '800', color: theme.ink },
  photo: { width: '100%', height: 160, borderRadius: 16, marginBottom: 8, backgroundColor: theme.surface },
  link: { color: theme.accent, fontWeight: '700', marginBottom: 12 },
  eventLabel: { color: theme.ink, fontWeight: '700', marginBottom: 8 },
  input: { backgroundColor: theme.surface, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, marginBottom: 8, color: theme.ink },
  dateField: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.surface, borderRadius: 12, paddingHorizontal: 12, minHeight: 48, marginBottom: 8 },
  dateText: { flex: 1, color: theme.ink, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(46, 16, 101, 0.45)', justifyContent: 'flex-end' },
  backdropCenter: { justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: 28 },
  sheetWide: { width: '100%', maxWidth: 520, alignSelf: 'center', borderRadius: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { backgroundColor: theme.surface, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  chipOn: { backgroundColor: theme.accent },
  chipText: { color: theme.ink, fontWeight: '700', fontSize: 12 },
  chipTextOn: { color: '#FFFFFF' },
  primary: { backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginBottom: 12 },
  primaryText: { color: '#FFFFFF', fontWeight: '800' },
  counterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  counter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  counterBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  calendar: { backgroundColor: theme.surface, borderRadius: 16, padding: 12, marginBottom: 12 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  weekRow: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', color: theme.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 },
  dayCell: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 10, margin: 1 },
  dayChosen: { backgroundColor: theme.soft },
  dayClosed: { backgroundColor: '#FEF2F2' },
  dayNum: { color: theme.ink, fontSize: 13, fontWeight: '800' },
  dayChosenText: { color: theme.accentDeep },
  dayMeta: { color: theme.muted, fontSize: 9, fontWeight: '700' },
  dayClosedText: { color: '#DC2626' },
  dayPast: { opacity: 0.45 },
  legend: { color: theme.muted, fontSize: 12, marginTop: 8, marginBottom: 0 },
  danger: { color: '#DC2626', fontWeight: '700', textAlign: 'center', marginBottom: 20 },
  accessory: { backgroundColor: '#F8FAFC', borderTopWidth: 1, borderTopColor: theme.line, alignItems: 'flex-end', paddingHorizontal: 16, paddingVertical: 10 },
  accessoryText: { color: theme.accent, fontWeight: '800', fontSize: 16 },
});
