import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PurpleScene, SceneBody } from '../component/Scene';
import { ScreenHeader } from '../component/ScreenHeader';
import { showToast } from '../component/Toast';
import { useAuth } from '../context/AuthContext';
import { broadcastController } from '../controllers/staff/broadcast';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { BroadcastAlert } from '../models/broadcast_alerts';
import { api } from '../services/api';
import { staffTheme as theme } from '../theme/palette';

function BroadcastList({ paused }: { paused: boolean }) {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [notices, setNotices] = useState<BroadcastAlert[]>([]);
  const [note, setNote] = useState('');
  const [editingId, setEditingId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [confirmId, setConfirmId] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setNotices(await broadcastController.list());
      setNote('');
    } catch (error: unknown) {
      setNote(error instanceof Error ? error.message : 'Could not load notices.');
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  useLiveRefresh(() => {
    if (!paused && !editingId && !confirmId) void load();
  });

  const startEdit = (notice: BroadcastAlert) => {
    setEditingId(notice.id);
    setTitle(notice.title);
    setMessage(notice.message);
    setError('');
    setConfirmId('');
  };

  const save = async () => {
    if (!title.trim() || !message.trim()) {
      setError('Enter a title and a message.');
      return;
    }
    try {
      setSaving(true);
      setError('');
      const rows = await broadcastController.update(editingId, title.trim(), message.trim(), staffId);
      if (!rows?.length) throw new Error('This broadcast was not updated.');
      showToast('Broadcast updated.');
      setEditingId('');
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Broadcast failed.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      setSaving(true);
      setError('');
      await broadcastController.remove(id, staffId);
      showToast('Broadcast removed.');
      setConfirmId('');
      if (editingId === id) setEditingId('');
      await load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not remove the broadcast.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PurpleScene>
    <SceneBody>
    <ScrollView style={styles.page} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenHeader onBack={() => router.setParams({ section: '', id: '' })} title="Notifications" fallback="/dashboard" />
      <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={() => router.setParams({ section: 'compose', id: '' })} accessibilityRole="button">
        <Text style={styles.primaryText}>Send a broadcast</Text>
      </Pressable>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {notices.length === 0 && !note ? <Text style={styles.note}>No broadcasts yet.</Text> : null}
      {notices.map((notice) => {
        const editing = editingId === notice.id;
        const confirming = confirmId === notice.id;
        return (
          <View key={notice.id} style={styles.card}>
            <View style={styles.icon}><Ionicons name="megaphone" size={18} color={theme.accent} /></View>
            <View style={{ flex: 1, gap: 8 }}>
              {editing ? (
                <>
                  <Text style={styles.label}>Title</Text>
                  <TextInput value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor={theme.muted} style={styles.input} />
                  <Text style={styles.label}>Message</Text>
                  <TextInput value={message} onChangeText={setMessage} placeholder="Message" placeholderTextColor={theme.muted} multiline style={[styles.input, styles.message]} />
                </>
              ) : (
                <>
                  <Text style={styles.title}>{notice.title}</Text>
                  <Text style={styles.body}>{notice.message}</Text>
                  <Text style={styles.time}>{notice.created_at ? new Date(notice.created_at).toLocaleString() : ''}</Text>
                </>
              )}
              {error && (editing || confirming) ? <Text style={styles.error}>{error}</Text> : null}
              {confirming ? (
                <View style={styles.actions}>
                  <Text style={styles.error}>Remove this broadcast?</Text>
                  <Pressable style={({ pressed }) => [styles.dangerButton, pressed ? { opacity: 0.7 } : null]} onPress={() => void remove(notice.id)} disabled={saving} accessibilityRole="button">
                    <Text style={styles.primaryText}>Remove</Text>
                  </Pressable>
                  <Pressable onPress={() => { setConfirmId(''); setError(''); }} accessibilityRole="button" style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
                    <Text style={styles.delete}>Keep it</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.actions}>
                  {editing ? (
                    <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={() => void save()} disabled={saving} accessibilityRole="button">
                      <Text style={styles.primaryText}>Save</Text>
                    </Pressable>
                  ) : (
                    <Pressable style={({ pressed }) => [styles.secondary, pressed ? { opacity: 0.7 } : null]} onPress={() => startEdit(notice)} accessibilityRole="button">
                      <Text style={styles.secondaryText}>Modify</Text>
                    </Pressable>
                  )}
                  <Pressable onPress={() => { setConfirmId(notice.id); setError(''); }} accessibilityRole="button" style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
                    <Text style={styles.delete}>Delete</Text>
                  </Pressable>
                  {editing ? (
                    <Pressable onPress={() => { setEditingId(''); setError(''); }} accessibilityRole="button" style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}>
                      <Text style={styles.cancel}>Cancel</Text>
                    </Pressable>
                  ) : null}
                </View>
              )}
            </View>
          </View>
        );
      })}
    </ScrollView>
    </SceneBody>
    </PurpleScene>
  );
}

function BroadcastForm({ noticeId, onClose }: { noticeId?: string; onClose: () => void }) {
  const { currentUser } = useAuth();
  const staffId = currentUser?.user_type === 'staff' ? currentUser.staff_id : '';
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const loadedFor = useRef('');

  const load = useCallback(async () => {
    if (!noticeId) return;
    const row = await api.broadcastAlerts.getById(noticeId);
    setTitle(row.title);
    setMessage(row.message);
  }, [noticeId]);

  useEffect(() => {
    if (!noticeId || loadedFor.current === noticeId) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void load()
        .then(() => {
          if (!cancelled) loadedFor.current = noticeId;
        })
        .catch(() => {
          if (!cancelled) setError('Could not load this broadcast.');
        });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [noticeId, load]);

  const save = async () => {
    if (!title.trim() || !message.trim()) {
      setError('Enter a title and a message.');
      return;
    }
    try {
      setError('');
      if (noticeId) {
        const rows = await broadcastController.update(noticeId, title.trim(), message.trim(), staffId);
        if (!rows?.length) throw new Error('This broadcast was not updated.');
        showToast('Broadcast updated.');
      } else {
        if (!staffId) return;
        await broadcastController.send(staffId, title.trim(), message.trim());
        showToast('Sent.');
        setTitle('');
        setMessage('');
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Broadcast failed.');
    }
  };

  const remove = async () => {
    if (!noticeId) return;
    try {
      setError('');
      await broadcastController.remove(noticeId, staffId);
      showToast('Broadcast removed.');
      setConfirming(false);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not remove the broadcast.');
    }
  };

  return (
    <PurpleScene>
    <SceneBody>
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <ScreenHeader
        onBack={onClose}
        title={noticeId ? 'Update broadcast' : 'Send a broadcast'}
        fallback="/dashboard"
      />
      <Text style={styles.label}>Title</Text>
      <TextInput placeholder="Title" placeholderTextColor={theme.muted} value={title} onChangeText={setTitle} style={styles.input} />
      <Text style={styles.label}>Message</Text>
      <TextInput placeholder="Message" placeholderTextColor={theme.muted} value={message} onChangeText={setMessage} multiline style={[styles.input, styles.message]} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable style={({ pressed }) => [styles.primary, pressed ? { opacity: 0.7 } : null]} onPress={save}>
        <Text style={styles.primaryText}>{noticeId ? 'Save' : 'Send'}</Text>
      </Pressable>
      {noticeId && !confirming ? <Pressable onPress={() => setConfirming(true)} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}><Text style={styles.delete}>Delete broadcast</Text></Pressable> : null}
      {noticeId && confirming ? (
        <View style={styles.confirm}>
          <Text style={styles.error}>Delete this broadcast?</Text>
          <Pressable style={({ pressed }) => [styles.dangerButton, pressed ? { opacity: 0.7 } : null]} onPress={remove}><Text style={styles.primaryText}>Remove</Text></Pressable>
          <Pressable onPress={() => setConfirming(false)} style={({ pressed }) => (pressed ? { opacity: 0.7 } : null)}><Text style={styles.delete}>Keep it</Text></Pressable>
        </View>
      ) : null}
    </ScrollView>
    </SceneBody>
    </PurpleScene>
  );
}

export default function BroadcastsScreen() {
  const { section, id } = useLocalSearchParams<{ section?: string; id?: string }>();
  if (section === 'compose' || section === 'notice') {
    return (
      <BroadcastForm
        key={`${section ?? ''}-${id ?? ''}`}
        noticeId={section === 'notice' ? id : undefined}
        onClose={() => router.setParams({ section: 'notices', id: '' })}
      />
    );
  }
  return <BroadcastList paused={false} />;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: 'transparent' },
  content: { padding: 20, paddingBottom: 150, gap: 12 },
  primary: { backgroundColor: theme.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontWeight: '800' },
  note: { color: theme.muted, marginBottom: 12 },
  card: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: theme.surface, borderRadius: 20, padding: 14 },
  icon: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#EDE9FE', alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800', color: theme.ink, fontSize: 16 },
  body: { color: theme.ink, marginTop: 4, lineHeight: 20 },
  time: { color: theme.muted, marginTop: 8, fontSize: 12 },
  label: { color: theme.accentDeep, fontSize: 12, fontWeight: '800' },
  input: { backgroundColor: theme.soft, borderWidth: 1.5, borderColor: theme.accent, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, color: theme.ink, fontSize: 16 },
  message: { minHeight: 120, textAlignVertical: 'top' },
  delete: { color: '#DC2626', fontWeight: '700', textAlign: 'center', paddingVertical: 8 },
  cancel: { color: theme.muted, fontWeight: '700', textAlign: 'center', paddingVertical: 8 },
  error: { color: '#DC2626', fontWeight: '700' },
  confirm: { gap: 8 },
  actions: { gap: 8 },
  secondary: { borderRadius: 14, paddingVertical: 12, alignItems: 'center', backgroundColor: '#EDE9FE' },
  secondaryText: { color: theme.accent, fontWeight: '800' },
  dangerButton: { backgroundColor: '#DC2626', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
});
