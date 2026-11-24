import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { DbPicker } from '../../component/DbPicker';
import { ThemedDatePicker } from '../../component/ThemedDatePicker';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { parkingController } from '../../controllers/parkingController';
import { Penalties } from '../../models/penalties';
import { penaltyNoticeImage } from '../../rules/penaltyNotice';
import { VIOLATIONS } from '../../rules/violations';
import { api } from '../../services/api';
import { staffTheme as theme } from '../../theme/palette';
import { useLayout } from '../../theme/useLayout';

function issuedLabel(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function StaffPenaltyScreen() {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [plate, setPlate] = useState('');
  const [violationId, setViolationId] = useState(VIOLATIONS[0].id);
  const [when, setWhen] = useState(new Date());
  const [remarks, setRemarks] = useState('');
  const [issuing, setIssuing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [issued, setIssued] = useState<Penalties | null>(null);
  const [picking, setPicking] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const layout = useLayout();
  const [recent, setRecent] = useState<Penalties[]>([]);
  const violation = VIOLATIONS.find((item) => item.id === violationId) || VIOLATIONS[0];

  const load = useCallback(async () => {
    if (!staffId) {
      setLoading(false);
      return;
    }
    try {
      const rows = await api.penalties.getByStaff(staffId);
      setRecent(rows);
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  }, [staffId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const issue = async () => {
    if (!staffId || !plate.trim() || issuing) return;
    try {
      setIssuing(true);
      const penalty = await parkingController.issuePenalty(plate.trim(), staffId, violation, when.toISOString(), remarks);
      setIssued(penalty);
      setRemarks('');
      showToast(`Penalty issued for ${penalty.plate_number}. RM ${Number(penalty.amount).toFixed(2)}.`);
      await load();
    } catch (error: unknown) {
      setIssued(null);
      showToast(error instanceof Error ? error.message : 'No penalty issued.', 'error');
    } finally {
      setIssuing(false);
    }
  };

  const qrSize = layout.landscape && !layout.tablet ? 140 : 200;

  return (
    <>
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.head}>
        <View style={styles.headSide} />
        <Text style={styles.title}>Issue Penalty</Text>
        <TouchableOpacity style={styles.qrButton} onPress={() => setQrOpen(true)}>
          <Ionicons name="qr-code-outline" size={22} color={theme.accent} />
        </TouchableOpacity>
      </View>
      <View style={styles.note}>
        <View style={styles.noteIcon}><Ionicons name="alert-circle" size={18} color={theme.accent} /></View>
        <Text style={styles.noteText}>Each violation type has its own QR. Write the plate on that notice. Scanning it fills only this fine.</Text>
      </View>

      <Text style={styles.section}>Violation Information</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Vehicle plate</Text>
        <TextInput
          value={plate}
          onChangeText={setPlate}
          placeholder="Enter plate number"
          placeholderTextColor={theme.muted}
          autoCapitalize="characters"
          autoCorrect={false}
          style={styles.plateInput}
        />

        <DbPicker
          label="Violation type"
          tint={theme.accent}
          ink={theme.ink}
          muted={theme.muted}
          field={theme.page}
          surface={theme.surface}
          value={violation.id}
          options={VIOLATIONS.map((item) => ({ value: item.id, label: `${item.label} · RM ${item.amount}` }))}
          onChange={setViolationId}
        />

        <Text style={styles.label}>Violation date and time</Text>
        <TouchableOpacity style={styles.field} onPress={() => setPicking(true)}>
          <Ionicons name="calendar-outline" size={18} color={theme.accent} />
          <Text style={styles.fieldText}>
            {when.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })} · {when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </TouchableOpacity>

        <Text style={styles.label}>Fine amount</Text>
        <View style={styles.amountBox}>
          <Text style={styles.amount}>RM {violation.amount.toFixed(2)}</Text>
          <Text style={styles.meta}>{violation.label}</Text>
        </View>

        <Text style={styles.label}>Remarks (optional)</Text>
        <TextInput
          value={remarks}
          onChangeText={setRemarks}
          placeholder="Add remarks..."
          placeholderTextColor={theme.muted}
          style={styles.remarks}
        />
      </View>

      <TouchableOpacity style={styles.issue} onPress={issue} disabled={issuing || !plate}>
        <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
        <Text style={styles.issueText}>{issuing ? 'Issuing...' : 'Issue Penalty'}</Text>
      </TouchableOpacity>

      {issued ? (
        <View style={styles.qrCard}>
          <Text style={styles.plate}>{issued.plate_number} · RM {Number(issued.amount).toFixed(2)}</Text>
          <Text style={styles.meta}>{issued.reason}</Text>
          <Text style={styles.meta}>
            {issued.student_id
              ? 'The owner already uses the app, so this fine is on their account. A parking pass does not change it.'
              : 'This plate is not registered yet. The fine stays on the plate and is given to the owner when they register it. A parking pass does not change it.'}
          </Text>
        </View>
      ) : null}
      <Text style={styles.section}>Recent Penalties</Text>
      {loading ? <ActivityIndicator color={theme.accent} /> : null}
      {!loading && recent.length === 0 ? <Text style={styles.meta}>No penalties issued yet.</Text> : null}
      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <View style={[styles.backdrop, (layout.tablet || layout.landscape) && styles.backdropCenter]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPicking(false)} />
          <View style={[styles.sheet, (layout.tablet || layout.landscape) && styles.sheetWide]}>
            <Text style={styles.section}>Violation date and time</Text>
            <View style={styles.calendar}>
              <ThemedDatePicker mode="datetime" value={when} onChange={setWhen} />
            </View>
            <TouchableOpacity style={styles.issue} onPress={() => setPicking(false)}>
              <Text style={styles.issueText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {recent.map((item) => (
        <View key={item.id} style={styles.row}>
          <View style={styles.rowIcon}><Ionicons name="car" size={16} color={theme.accent} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.plate}>{item.plate_number}</Text>
            <Text style={styles.meta}>{item.reason} · {issuedLabel(item.issued_at)}</Text>
          </View>
          <Text style={styles.fine}>RM {Number(item.amount).toFixed(2)}</Text>
        </View>
      ))}
    </ScrollView>
    <Modal visible={qrOpen} transparent animationType="fade" onRequestClose={() => setQrOpen(false)}>
      <View style={[styles.backdrop, styles.backdropCenter]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setQrOpen(false)} />
        <View style={[styles.sheet, styles.noticeSheet, { maxHeight: layout.height * 0.86 }]}>
          <Text style={styles.section}>Notice QR codes</Text>
          <Text style={styles.meta}>Each violation has its own code. Scroll to the one on the paper notice.</Text>
          <ScrollView style={{ maxHeight: layout.height * 0.86 - 168 }} contentContainerStyle={styles.qrListContent} showsVerticalScrollIndicator>
            {VIOLATIONS.map((item) => (
              <View key={item.id} style={styles.qrItem}>
                <Text style={styles.plate}>{item.label}</Text>
                <Text style={styles.fine}>RM {item.amount.toFixed(2)}</Text>
                <Image source={{ uri: penaltyNoticeImage(item.id, qrSize) }} style={{ width: qrSize, height: qrSize, marginTop: 8 }} />
              </View>
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.issue} onPress={() => setQrOpen(false)}>
            <Text style={styles.issueText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 120 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  headSide: { width: 40 },
  title: { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '800', color: theme.ink },
  qrButton: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#EDE9FE', borderRadius: 16, padding: 12, marginBottom: 18 },
  noteIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  noteText: { flex: 1, color: theme.ink, fontSize: 13 },
  section: { fontSize: 17, fontWeight: '800', color: theme.ink, marginBottom: 10, marginTop: 8 },
  card: { backgroundColor: theme.surface, borderRadius: 22, padding: 16 },
  label: { fontWeight: '700', color: theme.ink, marginBottom: 8, marginTop: 12 },
  plateInput: { backgroundColor: theme.page, borderRadius: 14, paddingHorizontal: 14, minHeight: 52, color: theme.ink, fontSize: 16, fontWeight: '700' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E7E0F4', paddingHorizontal: 14, minHeight: 52 },
  fieldText: { flex: 1, color: theme.accentDeep, fontSize: 16, fontWeight: '700', paddingVertical: 14 },
  backdrop: { flex: 1, backgroundColor: 'rgba(46, 16, 101, 0.45)', justifyContent: 'flex-end' },
  backdropCenter: { justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: 28 },
  sheetWide: { width: '100%', maxWidth: 760, alignSelf: 'center', borderRadius: 24 },
  calendar: { backgroundColor: '#FFFFFF', borderRadius: 18 },
  amountBox: { backgroundColor: '#F3E8FF', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  amount: { color: theme.accentDeep, fontWeight: '800', fontSize: 20 },
  remarks: { backgroundColor: theme.page, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 12, minHeight: 72, color: theme.ink, textAlignVertical: 'top' },
  issue: { marginTop: 16, backgroundColor: theme.accent, borderRadius: 16, paddingVertical: 16, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 },
  issueText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  qrCard: { alignItems: 'center', marginTop: 16, backgroundColor: theme.surface, borderRadius: 18, padding: 16 },
  noticeSheet: { width: '100%', maxWidth: 420, alignSelf: 'center', borderRadius: 24 },
  qrListContent: { alignItems: 'center', paddingBottom: 4 },
  qrItem: { alignItems: 'center', width: '100%', paddingVertical: 14, borderTopWidth: 1, borderTopColor: '#E7E0F4' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: 16, padding: 14, marginBottom: 8 },
  rowIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center' },
  plate: { fontWeight: '800', color: theme.ink },
  meta: { color: theme.muted, fontSize: 12, marginTop: 2 },
  fine: { color: theme.accent, fontWeight: '800' },
});
