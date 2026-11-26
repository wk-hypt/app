import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { EntrySheet } from '../component/EntrySheet';
import { ScreenHeader } from '../component/ScreenHeader';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { staffController } from '../controllers/staffController';
import { BroadcastAlert } from '../models/broadcast_alerts';
import { api } from '../services/api';
import { staffTheme as theme } from '../theme/palette';

function BroadcastList() {
  const [notices, setNotices] = useState<BroadcastAlert[]>([]);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await staffController.getDashboard();
      setNotices(data.notices);
      setNote('');
    } catch (error: unknown) {
      setNote(error instanceof Error ? error.message : 'Could not load notices.');
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenHeader onBack={() => router.setParams({ section: '', id: '' })} title="Notifications" subtitle="Open one to update or delete it" fallback="/dashboard" />
      <TouchableOpacity style={styles.primary} onPress={() => router.setParams({ section: 'compose', id: '' })}>
        <Text style={styles.primaryText}>Send a broadcast</Text>
      </TouchableOpacity>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {notices.length === 0 && !note ? <Text style={styles.note}>No broadcasts yet.</Text> : null}
      {notices.map((notice) => (
        <TouchableOpacity key={notice.id} style={styles.card} onPress={() => router.setParams({ section: 'notice', id: notice.id })}>
          <View style={styles.icon}><Ionicons name="megaphone" size={18} color={theme.accent} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{notice.title}</Text>
            <Text style={styles.body}>{notice.message}</Text>
            <Text style={styles.time}>{notice.created_at ? new Date(notice.created_at).toLocaleString() : ''}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.muted} />
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

function BroadcastForm({ open, noticeId, onClose }: { open: boolean; noticeId?: string; onClose: () => void }) {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (!noticeId) return;
    const row = await api.broadcastAlerts.getById(noticeId);
    setTitle(row.title);
    setMessage(row.message);
  }, [noticeId]);

  useEffect(() => {
    if (!open || !noticeId) return;
    const timer = setTimeout(() => { void load().catch(() => showToast('Could not load this broadcast.', 'error')); }, 0);
    return () => clearTimeout(timer);
  }, [open, noticeId, load]);

  const save = async () => {
    if (!title.trim() || !message.trim()) {
      showToast('Enter a title and a message.', 'error');
      return;
    }
    try {
      if (noticeId) {
        await staffController.updateBroadcast(noticeId, title.trim(), message.trim(), staffId);
        showToast('Broadcast updated.');
      } else {
        if (!staffId) return;
        await staffController.broadcast(staffId, title.trim(), message.trim());
        showToast('Broadcast sent. Students will see it on Home.');
        setTitle('');
        setMessage('');
      }
      onClose();
    } catch (error: unknown) {
      showToast(error instanceof Error ? error.message : 'Broadcast failed.', 'error');
    }
  };

  const remove = () => {
    if (!noticeId) return;
    Alert.alert('Remove broadcast', title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await staffController.deleteBroadcast(noticeId, staffId);
            showToast('Broadcast removed.');
            onClose();
          } catch (error: unknown) {
            showToast(error instanceof Error ? error.message : 'Could not remove the broadcast.', 'error');
          }
        },
      },
    ]);
  };

  return (
    <EntrySheet
      open={open}
      onClose={onClose}
      title={noticeId ? 'Update broadcast' : 'Send a broadcast'}
      subtitle={noticeId ? undefined : 'Students see the title and message on Home.'}
    >
      <TextInput placeholder="Title" placeholderTextColor={theme.muted} value={title} onChangeText={setTitle} style={styles.input} />
      <TextInput placeholder="Message" placeholderTextColor={theme.muted} value={message} onChangeText={setMessage} multiline style={[styles.input, styles.message]} />
      <TouchableOpacity style={styles.primary} onPress={save}>
        <Text style={styles.primaryText}>{noticeId ? 'Save' : 'Send to students'}</Text>
      </TouchableOpacity>
      {noticeId ? <TouchableOpacity onPress={remove}><Text style={styles.delete}>Delete broadcast</Text></TouchableOpacity> : null}
    </EntrySheet>
  );
}

export default function BroadcastsScreen() {
  const { section, id } = useLocalSearchParams<{ section?: string; id?: string }>();
  const editing = section === 'notice';
  return (
    <>
      <BroadcastList />
      <BroadcastForm
        open={editing || section === 'compose'}
        noticeId={editing ? id : undefined}
        onClose={() => router.setParams({ section: 'notices', id: '' })}
      />
    </>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 48, gap: 12 },
  primary: { backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontWeight: '800' },
  note: { color: theme.muted, marginBottom: 12 },
  card: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: theme.surface, borderRadius: 20, padding: 14 },
  icon: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800', color: theme.ink, fontSize: 16 },
  body: { color: theme.ink, marginTop: 4, lineHeight: 20 },
  time: { color: theme.muted, marginTop: 8, fontSize: 12 },
  input: { backgroundColor: theme.surface, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, color: theme.ink },
  message: { minHeight: 120, textAlignVertical: 'top' },
  delete: { color: '#DC2626', fontWeight: '700', textAlign: 'center', paddingVertical: 8 },
});
