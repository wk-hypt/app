import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

export default function StudentAccountScreen() {
  const { currentUser, currentUserRole, signOut, updateCurrentUser } = useAuth();
  const student = currentUser?.user_type === 'student' ? currentUser : null;
  const [fullName, setFullName] = useState(student?.full_name || '');
  const [program, setProgram] = useState(student?.program || '');
  const [email, setEmail] = useState(student?.email || '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => signOut() },
    ]);
  };

  const handleSave = async () => {
    if (!student?.student_id) return;
    try {
      setSaving(true);
      const updates: Record<string, string> = {
        full_name: fullName.trim(),
        program: program.trim(),
        email: email.trim(),
      };
      if (password.trim()) {
        updates.password = password.trim();
      }
      const rows = await api.students.update(student.student_id, updates);
      const updated = rows[0];
      if (updated) {
        updateCurrentUser({ ...student, ...updated, user_type: 'student' });
      }
      setPassword('');
      Alert.alert('Saved', 'Your student profile was updated.');
    } catch (error: any) {
      Alert.alert('Update failed', error.message || 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={['#2563EB', '#1D4ED8']} style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={styles.roleBadge}>
            <Ionicons name="school" size={14} color="#FFFFFF" />
            <Text style={styles.roleBadgeText}>TAR UMT Student</Text>
          </View>
          <Ionicons name="shield-checkmark" size={24} color="#93C5FD" />
        </View>
        <Text style={styles.heroTitle}>{fullName || 'Student Portal'}</Text>
        <Text style={styles.heroSubtitle}>{student?.student_id || 'No student ID'}</Text>
      </LinearGradient>

      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>Profile (Create on signup • Read • Update here)</Text>
        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>Student ID</Text>
          <Text style={styles.infoValue}>{student?.student_id || 'N/A'}</Text>
          <View style={styles.divider} />
          <Text style={styles.infoLabel}>Full Name</Text>
          <TextInput value={fullName} onChangeText={setFullName} style={styles.input} />
          <Text style={styles.infoLabel}>Program</Text>
          <TextInput value={program} onChangeText={setProgram} style={styles.input} placeholder="e.g. Diploma in Computer Science" />
          <Text style={styles.infoLabel}>Institutional Email</Text>
          <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" style={styles.input} />
          <Text style={styles.infoLabel}>New Password (leave blank to keep)</Text>
          <TextInput value={password} onChangeText={setPassword} secureTextEntry style={styles.input} />
          <Text style={styles.infoLabel}>Access Role</Text>
          <Text style={styles.infoValue}>{(currentUserRole || 'student').toUpperCase()}</Text>
        </View>
        <TouchableOpacity style={styles.saveButton} onPress={handleSave} disabled={saving}>
          <Text style={styles.saveButtonText}>{saving ? 'Saving...' : 'Update Profile'}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
        <Ionicons name="log-out-outline" size={18} color="#DC2626" />
        <Text style={styles.signOutText}>Sign Out of Account</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  contentContainer: { padding: 20, paddingBottom: 100 },
  heroCard: {
    borderRadius: 24,
    padding: 24,
    marginBottom: 24,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  roleBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  heroTitle: { fontSize: 26, fontWeight: '800', color: '#FFFFFF', marginBottom: 4 },
  heroSubtitle: { fontSize: 14, color: '#93C5FD' },
  sectionContainer: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 12 },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  infoLabel: { fontSize: 12, color: '#64748B', fontWeight: '500', marginBottom: 4, marginTop: 8 },
  infoValue: { fontSize: 15, color: '#1E293B', fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1E293B',
  },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 8 },
  saveButton: {
    marginTop: 12,
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  signOutButton: {
    flexDirection: 'row',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingVertical: 16,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  signOutText: { color: '#DC2626', fontSize: 15, fontWeight: '700' },
});
