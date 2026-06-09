import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import type { Circle, CircleMessage } from '@/src/models/types';
import { useServices } from '@/src/services/ServicesContext';

export default function CircleChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { circles, currentUser, allUsers } = useServices();
  const [circle, setCircle] = useState<Circle | null>(null);
  const [messages, setMessages] = useState<CircleMessage[]>([]);
  const [input, setInput] = useState('');
  const listRef = useRef<FlatList<CircleMessage>>(null);
  const sendingRef = useRef(false);

  useEffect(() => {
    circles.fetchCircle(id).then(setCircle);
    circles.fetchMessages(id).then(setMessages);
  }, [id, circles]);

  useEffect(() => {
    const unsub = circles.subscribeToMessages(id, (m) =>
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m])),
    );
    return unsub;
  }, [id, circles]);

  useEffect(() => {
    if (messages.length > 0) listRef.current?.scrollToEnd({ animated: true });
  }, [messages.length]);

  const nameFor = useCallback(
    (uid: string) => allUsers.find((u) => u.id === uid)?.name ?? 'Someone',
    [allUsers],
  );

  const send = async () => {
    if (!currentUser || sendingRef.current) return;
    const text = input.trim();
    if (!text) return;
    sendingRef.current = true;
    setInput('');
    const m = await circles.sendMessage(id, currentUser.id, text);
    setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    sendingRef.current = false;
  };

  if (!currentUser) return null;

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: circle?.name ?? 'Circle',
          headerRight: () => (
            <Pressable onPress={() => router.push(`/circle-invite/${id}` as never)} hitSlop={8}>
              <Text style={styles.inviteAction}>Invite</Text>
            </Pressable>
          ),
        }}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const isMe = item.senderID === currentUser.id;
            return (
              <View style={[styles.bubbleRow, isMe ? styles.right : styles.left]}>
                <View style={{ maxWidth: '78%' }}>
                  {!isMe && <Text style={styles.sender}>{nameFor(item.senderID)}</Text>}
                  <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
                    <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>{item.text}</Text>
                  </View>
                </View>
              </View>
            );
          }}
        />
        <View style={styles.inputRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Message…"
            placeholderTextColor={Colors.inkSoft}
            style={styles.input}
            multiline
          />
          <Pressable onPress={send} disabled={input.trim().length === 0} style={styles.sendBtn}>
            <Text style={[styles.sendIcon, input.trim().length === 0 && { color: Colors.inkSoft }]}>↑</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  inviteAction: { ...Type.label(), fontSize: 15, color: Colors.accent },
  list: { padding: Spacing.sm, gap: Spacing.xs },
  bubbleRow: { flexDirection: 'row', marginVertical: 2 },
  right: { justifyContent: 'flex-end' },
  left: { justifyContent: 'flex-start' },
  sender: { ...Type.micro(), color: Colors.inkSoft, marginBottom: 2, marginLeft: 4 },
  bubble: { paddingHorizontal: Spacing.sm, paddingVertical: 10, borderRadius: 16 },
  bubbleMe: { backgroundColor: Colors.accent },
  bubbleThem: { backgroundColor: Colors.surface },
  bubbleText: { ...Type.body(), color: Colors.ink },
  bubbleTextMe: { color: Colors.surface },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    gap: Spacing.xs,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    color: Colors.ink,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...Type.body(),
  },
  sendBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sendIcon: { color: Colors.accent, fontSize: 28, fontWeight: '700' },
});
