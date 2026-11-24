import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ScreenHeader } from '../../component/ScreenHeader';
import { showToast } from '../../component/Toast';
import { useAuth } from '../../context/AuthContext';
import { staffController } from '../../controllers/staffController';
import { BroadcastAlert } from '../../models/broadcast_alerts';
import { staffTheme as theme } from '../../theme/palette';

export default function StaffNoticesScreen() {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [notices, setNotices] = useState<BroadcastAlert[]>([]);
  const [note, setNote] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await staffController.getDashboard();
      setNotices(data.notices);
      setNote('');
    } catch (error: unknown) {
      setNote(error instanceof Error ? error.message : 'Could not load notices.');
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    const poll = setInterval(() => {
      void load();
    }, 15000);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
    };
  }, [load]);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenHeader title="Notifications" subtitle="Broadcasts on Student Home" fallback="/dashboard" />
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {notices.length === 0 && !note ? <Text style={styles.note}>No broadcasts yet. Use Broadcast on the dashboard to write one.</Text> : null}
      {notices.map((notice) => (
        <View key={notice.id} style={styles.card}>
          <View style={styles.row}>
          <View style={styles.icon}><Ionicons name="megaphone" size={18} color={theme.accent} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{notice.title}</Text>
            <Text style={styles.body}>{notice.message}</Text>
            <Text style={styles.time}>{notice.created_at ? new Date(notice.created_at).toLocaleString() : ''}</Text>
          </View>
          <View style={styles.actions}>
          <Text
            style={styles.edit}
            onPress={() => {
              setEditingId(notice.id);
              setTitle(notice.title);
              setMessage(notice.message);
            }}
          >
            Edit
          </Text>
          <Text
            style={styles.delete}
            onPress={() => {
              Alert.alert('Remove broadcast', notice.title, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Remove',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await staffController.deleteBroadcast(notice.id, staffId);
                      load();
                      showToast('Broadcast removed.');
                    } catch (error: unknown) {
                      showToast(error instanceof Error ? error.message : 'Could not remove the broadcast.', 'error');
                    }
                  },
                },
              ]);
            }}
          >
            Remove
          </Text>
          </View>
          </View>
          {editingId === notice.id ? (
            <View style={styles.editor}>
              <TextInput value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor={theme.muted} style={styles.input} />
              <TextInput value={message} onChangeText={setMessage} placeholder="Message" placeholderTextColor={theme.muted} style={styles.input} multiline />
              <Text
                style={styles.edit}
                onPress={async () => {
                  if (!title.trim() || !message.trim()) {
                    showToast('Enter a title and a message.', 'error');
                    return;
                  }
                  try {
                    await staffController.updateBroadcast(notice.id, title.trim(), message.trim(), staffId);
                    setEditingId(null);
                    load();
                    showToast('Broadcast updated.');
                  } catch (error: unknown) {
                    showToast(error instanceof Error ? error.message : 'Could not update the broadcast.', 'error');
                  }
                }}
              >
                Save
              </Text>
            </View>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.page },
  content: { padding: 20, paddingBottom: 48 },
  note: { color: theme.muted, marginBottom: 12 },
  card: { backgroundColor: theme.surface, borderRadius: 20, padding: 14, marginBottom: 12, gap: 12 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  icon: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800', color: theme.ink, fontSize: 16 },
  body: { color: theme.ink, marginTop: 4, lineHeight: 20 },
  time: { color: theme.muted, marginTop: 8, fontSize: 12 },
  actions: { gap: 10 },
  edit: { color: theme.accent, fontWeight: '700', fontSize: 12 },
  delete: { color: '#DC2626', fontWeight: '700', fontSize: 12 },
  editor: { gap: 8 },
  input: { borderWidth: 1, borderColor: theme.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: theme.ink },
});
