import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { supabase } from '@/src/services/supabase';

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'email' | 'otp'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async () => {
    setError(null);
    if (!email.includes('@')) {
      setError('Please enter a valid email.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true },
    });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setStage('otp');
  };

  const verifyCode = async () => {
    setError(null);
    if (code.length < 4) {
      setError('Enter the code from your email.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'email',
    });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    router.replace('/');
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={styles.root}>
        <View style={styles.content}>
          <Text style={styles.title}>Welcome to Arete</Text>
          <Text style={styles.subtitle}>
            {stage === 'email'
              ? 'Enter your email to sign in or sign up'
              : `Enter the code we sent to ${email}`}
          </Text>

          {stage === 'email' ? (
            <>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={Colors.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                style={styles.input}
                returnKeyType="done"
                onSubmitEditing={sendCode}
              />
              {error && <Text style={styles.error}>{error}</Text>}
              <PrimaryButton title={loading ? 'Sending…' : 'Send code'} onPress={sendCode} disabled={loading} />
            </>
          ) : (
            <>
              <TextInput
                value={code}
                onChangeText={(t) => setCode(t.replace(/[^0-9]/g, '').slice(0, 10))}
                placeholder="Code from email"
                placeholderTextColor={Colors.textSecondary}
                keyboardType="number-pad"
                style={styles.input}
                returnKeyType="done"
                onSubmitEditing={verifyCode}
              />
              {error && <Text style={styles.error}>{error}</Text>}
              {loading ? (
                <ActivityIndicator color={Colors.accent} />
              ) : (
                <>
                  <PrimaryButton title="Verify" onPress={verifyCode} />
                  <PrimaryButton
                    title="Use a different email"
                    onPress={() => setStage('email')}
                    variant="outlined"
                  />
                </>
              )}
            </>
          )}
        </View>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { flex: 1, padding: Spacing.md, justifyContent: 'center', gap: Spacing.sm },
  title: { ...Type.headline(32), color: Colors.textPrimary, textAlign: 'center' },
  subtitle: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center', marginBottom: Spacing.md },
  input: {
    ...Type.body(),
    color: Colors.textPrimary,
    backgroundColor: Colors.surface,
    borderRadius: Radius.input,
    padding: 14,
  },
  error: { ...Type.micro(), color: Colors.accentSecondary },
});
