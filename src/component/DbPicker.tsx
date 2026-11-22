import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export function DbPicker({
  label,
  value,
  options,
  onChange,
  tint = '#2E8AD4',
  ink = '#16324F',
  muted = '#6B8499',
  field = '#F4F9FD',
  surface = '#FFFFFF',
  compact = false,
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
  tint?: string;
  ink?: string;
  muted?: string;
  field?: string;
  surface?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((item) => item.value === value) ?? options[0];

  return (
    <View style={compact ? undefined : styles.block}>
      {compact ? null : <Text style={[styles.label, { color: ink }]}>{label}</Text>}
      <Pressable
        onPress={() => options.length && setOpen(true)}
        style={[styles.field, { backgroundColor: field, borderColor: `${tint}33` }, compact && styles.compact]}
      >
        <Text style={[styles.value, { color: selected ? ink : muted }]} numberOfLines={1}>
          {selected?.label || label}
        </Text>
        <Ionicons name="chevron-down" size={18} color={tint} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: surface }]} onPress={() => undefined}>
            <Text style={[styles.sheetTitle, { color: ink }]}>{label}</Text>
            <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
              {options.map((item) => {
                const on = item.value === (selected?.value ?? '');
                return (
                  <Pressable
                    key={item.value}
                    onPress={() => {
                      onChange(item.value);
                      setOpen(false);
                    }}
                    style={[styles.option, on && { backgroundColor: `${tint}18` }]}
                  >
                    <Text style={[styles.optionText, { color: ink }, on && { color: tint }]}>{item.label}</Text>
                    {on ? <Ionicons name="checkmark" size={18} color={tint} /> : null}
                  </Pressable>
                );
              })}
              {options.length === 0 ? <Text style={[styles.empty, { color: muted }]}>Nothing to choose yet.</Text> : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 10 },
  label: { fontSize: 14, fontWeight: '700', marginBottom: 8 },
  field: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compact: { minHeight: 48, backgroundColor: '#FFFFFF' },
  value: { flex: 1, fontSize: 16, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 16, paddingBottom: 28, maxHeight: '70%' },
  sheetTitle: { fontSize: 18, fontWeight: '800', paddingHorizontal: 20, marginBottom: 8 },
  list: { paddingHorizontal: 12 },
  option: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionText: { flex: 1, fontSize: 16, fontWeight: '600' },
  empty: { padding: 16, fontSize: 15 },
});
