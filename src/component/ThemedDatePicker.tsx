import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

const INK = '#2E1065';

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function shift(value: Date, hours: number, minutes: number) {
  const next = new Date(value);
  next.setHours(next.getHours() + hours, next.getMinutes() + minutes, 0, 0);
  return next;
}

export function ThemedDatePicker({
  mode = 'date',
  value,
  onChange,
  tint = '#7C3AED',
  minimumDate,
}: {
  mode?: 'date' | 'time' | 'datetime';
  value: Date;
  onChange: (date: Date) => void;
  tint?: string;
  minimumDate?: Date;
}) {
  const { width, height } = useWindowDimensions();
  const phoneLandscape = width > height && Math.min(width, height) < 600;
  const wide = mode === 'datetime' && (width >= 768 || phoneLandscape);
  const widthCap = wide ? Math.floor((width - 72) * 0.62) : width - 48;
  const preferred = !phoneLandscape && width >= 1024 ? 460 : !phoneLandscape && width >= 768 ? 420 : widthCap;
  const budget = phoneLandscape ? height - (wide ? 120 : 168) : height;
  const heightCap = Math.floor(Math.max(168, budget - 70) * 7 / 6);
  const frame = Math.max(168, Math.min(preferred, heightCap));
  const cell = Math.floor(frame / 7);
  const showDate = mode !== 'time';
  const showTime = mode !== 'date';
  const minimum = minimumDate ?? new Date();
  const earliestDay = startOfDay(minimum);
  const choose = (date: Date) => {
    if (mode === 'date') {
      const day = startOfDay(date);
      onChange(day.getTime() < earliestDay.getTime() ? earliestDay : day);
      return;
    }
    onChange(date.getTime() < minimum.getTime() ? new Date(minimum) : date);
  };
  const year = value.getFullYear();
  const month = value.getMonth();
  const first = new Date(year, month, 1);
  const start = first.getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(start).fill(null), ...Array.from({ length: days }, (_, index) => index + 1)];

  const calendar = (
    <View style={{ width: frame }}>
      <View style={styles.monthRow}>
        <Pressable
          disabled={new Date(year, month, 0).getTime() < earliestDay.getTime()}
          onPress={() => choose(new Date(year, month - 1, Math.min(value.getDate(), 28), value.getHours(), value.getMinutes()))}
        >
          <Text style={[styles.nav, { color: tint }, new Date(year, month, 0).getTime() < earliestDay.getTime() && styles.navOff]}>‹</Text>
        </Pressable>
        <Text style={styles.month}>{first.toLocaleDateString([], { month: 'long', year: 'numeric' })}</Text>
        <Pressable onPress={() => choose(new Date(year, month + 1, Math.min(value.getDate(), 28), value.getHours(), value.getMinutes()))}>
          <Text style={[styles.nav, { color: tint }]}>›</Text>
        </Pressable>
      </View>
      <View style={styles.grid}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, index) => (
          <Text key={`${label}-${index}`} style={[styles.weekday, { width: cell }]}>{label}</Text>
        ))}
        {cells.map((day, index) => {
          const date = day == null ? null : new Date(year, month, day, value.getHours(), value.getMinutes());
          const past = date != null && startOfDay(date).getTime() < earliestDay.getTime();
          const selected = date != null && !past && sameDay(value, date);
          return (
            <Pressable
              key={`${day ?? 'e'}-${index}`}
              disabled={day == null || past}
              onPress={() => date != null && choose(date)}
              style={[styles.day, { width: cell, height: cell }, selected && { backgroundColor: tint }]}
            >
              <Text style={[styles.dayText, cell < 34 && styles.dayTextSmall, past && styles.dayTextOff, selected && styles.dayTextOn]}>{day ?? ''}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const clock = (
    <View style={[styles.clockCard, { borderColor: `${tint}33` }]}>
      <Text style={styles.clockLabel}>Time</Text>
      <Text style={[styles.clock, { color: tint }]}>{value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
      <View style={styles.timeRow}>
        <Pressable style={[styles.step, { backgroundColor: `${tint}18` }, shift(value, -1, 0).getTime() < minimum.getTime() && styles.stepOff]} disabled={shift(value, -1, 0).getTime() < minimum.getTime()} onPress={() => choose(shift(value, -1, 0))}><Text style={[styles.stepText, { color: tint }]}>Hour −</Text></Pressable>
        <Pressable style={[styles.step, { backgroundColor: `${tint}18` }]} onPress={() => choose(shift(value, 1, 0))}><Text style={[styles.stepText, { color: tint }]}>Hour +</Text></Pressable>
      </View>
      <View style={styles.timeRow}>
        <Pressable style={[styles.step, { backgroundColor: `${tint}18` }, shift(value, 0, -5).getTime() < minimum.getTime() && styles.stepOff]} disabled={shift(value, 0, -5).getTime() < minimum.getTime()} onPress={() => choose(shift(value, 0, -5))}><Text style={[styles.stepText, { color: tint }]}>Min −</Text></Pressable>
        <Pressable style={[styles.step, { backgroundColor: `${tint}18` }]} onPress={() => choose(shift(value, 0, 5))}><Text style={[styles.stepText, { color: tint }]}>Min +</Text></Pressable>
      </View>
    </View>
  );

  return (
    <View style={[styles.wrap, wide && styles.split]}>
      {showDate ? calendar : null}
      {showTime ? clock : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 16 },
  split: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  month: { color: INK, fontSize: 16, fontWeight: '800' },
  nav: { fontSize: 28, fontWeight: '700', paddingHorizontal: 8 },
  navOff: { opacity: 0.25 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { textAlign: 'center', color: '#7C7390', fontWeight: '700', marginBottom: 4 },
  day: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  dayText: { color: INK, fontWeight: '700', fontSize: 15 },
  dayTextSmall: { fontSize: 12 },
  dayTextOn: { color: '#FFFFFF' },
  dayTextOff: { color: '#C8C0D4' },
  clockCard: { minWidth: 180, borderWidth: 1, borderRadius: 18, padding: 14, backgroundColor: '#FFFFFF', alignItems: 'center', gap: 8 },
  clockLabel: { color: '#7C7390', fontWeight: '700' },
  clock: { fontSize: 28, fontWeight: '800' },
  timeRow: { flexDirection: 'row', gap: 8 },
  step: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  stepOff: { opacity: 0.35 },
  stepText: { fontWeight: '800' },
});
