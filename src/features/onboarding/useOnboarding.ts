import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const KEY = 'onboarding_v1';

export interface OnboardingState {
  name: string;
  profileImageURLs: string[];
  tags: string[];
  bio: string;
  savedAnswer: string;
}

const initial: OnboardingState = {
  name: '',
  profileImageURLs: [],
  tags: [],
  bio: '',
  savedAnswer: '',
};

export function useOnboarding() {
  const [state, setState] = useState<OnboardingState>(initial);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) setState({ ...initial, ...JSON.parse(raw) });
      } catch {}
      setLoaded(true);
    })();
  }, []);

  const update = useCallback((patch: Partial<OnboardingState>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const reset = useCallback(async () => {
    setState(initial);
    await AsyncStorage.removeItem(KEY);
  }, []);

  return { state, update, reset, loaded };
}

export const ONBOARDING_DONE_KEY = 'hasCompletedOnboarding_v1';

export async function markOnboardingDone() {
  await AsyncStorage.setItem(ONBOARDING_DONE_KEY, '1');
}

export async function readOnboardingDone(): Promise<boolean> {
  const v = await AsyncStorage.getItem(ONBOARDING_DONE_KEY);
  return v === '1';
}
