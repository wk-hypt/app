import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { parkingController } from '../../controllers/parkingController';
import { Penalties } from '../../models/penalties';
import { api } from '../../services/api';
import { staffTheme as theme } from '../../theme/palette';

function issuedLabel(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function StaffPenaltyScreen() {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [plate, setPlate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [issuing, setIssuing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [issued, setIssued] = useState<Penalties | null>(null);
  const [recent, setRecent] = useState<Penalties[]>([]);
  const today = new Date().toLocaleString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const load = useCallback(async () => {
    if (!staffId) {
      setLoading(false);
      return;
    }
    try {
      setRecent(await api.penalties.getByStaff(staffId));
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
      const penalty = await parkingController.issueUnregisteredPenalty(plate, staffId, remarks);
      setIssued(penalty);
      setPlate('');
      setRemarks('');
      await load();
    } catch (error: any) {
      setIssued(null);
      Alert.alert('No penalty issued', error.message || 'Please try again.');
    } finally {
      setIssuing(false);
    }
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Issue Penalty</Text>
      <View style={styles.note}>
        <View style={styles.noteIcon}><Ionicons name="alert-circle" size={18} color={theme.accent} /></View>
        <Text style={styles.noteText}>Please ensure the violation is valid before issuing a penalty.</Text>
      </View>

      <Text style={styles.section}>Violation Information</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Vehicle Plate</Text>
        <View style={styles.field}>
          <Ionicons name="car-outline" size={18} color={theme.muted} />
          <TextInput value={plate} onChangeText={setPlate} autoCapitalize="characters" placeholder="WTH2437" placeholderTextColor={theme.muted} style={styles.input} />
        </View>

        <Text style={styles.label}>Violation Type</Text>
        <View style={styles.field}>
          <Ionicons name="warning-outline" size={18} color={theme.muted} />
          <Text style={styles.fieldText}>Did not register parking</Text>
        </View>

        <Text style={styles.label}>Violation Date & Time</Text>
        <View style={styles.field}>
          <Ionicons name="calendar-outline" size={18} color={theme.muted} />
          <Text style={styles.fieldText}>{today}</Text>
        </View>

        <Text style={styles.label}>Fine Amount</Text>
        <View style={styles.amountBox}>
          <Text style={styles.amount}>RM {parkingController.fees.penalty.toFixed(2)}</Text>
        </View>

        <Text style={styles.label}>Remarks (Optional)</Text>
        <TextInput
          value={remarks}
          onChangeText={setRemarks}
          placeholder="Add remarks..."
          placeholderTextColor={theme.muted}
          style={styles.remarks}
        />
      </View>

      <TouchableOpacity style={styles.issue} onPress={issue} disabled={issuing}>
        <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
        <Text style={styles.issueText}>{issuing ? 'Issuing...' : 'Issue Penalty'}</Text>
      </TouchableOpacity>

      {issued ? (
        <View style={styles.qrCard}>
          <Image
            source={{ uri: `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(issued.qr_code_hash)}` }}
            style={styles.qr}
          />
          <Text style={styles.plate}>{issued.plate_number} · RM {Number(issued.amount).toFixed(2)}</Text>
          <Text style={styles.meta}>{issued.qr_code_hash}</Text>
        </View>
      ) : null}

      <Text style={styles.section}>Recent Penalties</Text>
      {loading ? <ActivityIndicator color={theme.accent} /> : null}
      {!loading && recent.length === 0 ? <Text style={styles.meta}>No penalties issued yet.</Text> : null}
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
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 120 },
  title: { textAlign: 'center', fontSize: 20, fontWeight: '800', color: theme.ink, marginBottom: 16 },
  note: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#EDE9FE', borderRadius: 16, padding: 12, marginBottom: 18 },
  noteIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  noteText: { flex: 1, color: theme.ink, fontSize: 13 },
  section: { fontSize: 17, fontWeight: '800', color: theme.ink, marginBottom: 10, marginTop: 8 },
  card: { backgroundColor: theme.surface, borderRadius: 22, padding: 16 },
  label: { fontWeight: '700', color: theme.ink, marginBottom: 8, marginTop: 10 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.page, borderRadius: 14, paddingHorizontal: 12 },
  input: { flex: 1, paddingVertical: 12, color: theme.ink },
  fieldText: { flex: 1, paddingVertical: 14, color: theme.ink, fontWeight: '600' },
  amountBox: { backgroundColor: '#F3E8FF', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  amount: { color: theme.accentDeep, fontWeight: '800', fontSize: 20 },
  remarks: { backgroundColor: theme.page, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 12, minHeight: 72, color: theme.ink, textAlignVertical: 'top' },
  issue: { marginTop: 16, backgroundColor: theme.accent, borderRadius: 16, paddingVertical: 16, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 },
  issueText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  qrCard: { alignItems: 'center', marginTop: 16, backgroundColor: theme.surface, borderRadius: 18, padding: 16 },
  qr: { width: 180, height: 180, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: 16, padding: 14, marginBottom: 8 },
  rowIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center' },
  plate: { fontWeight: '800', color: theme.ink },
  meta: { color: theme.muted, fontSize: 12, marginTop: 2 },
  fine: { color: theme.accent, fontWeight: '800' },
});
