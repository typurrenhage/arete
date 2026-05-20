import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Show notifications while the app is in the foreground too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPushNotifications(userID: string): Promise<void> {
  if (!Device.isDevice) {
    // Simulators don't get push. Bail quietly.
    return;
  }

  // Request permission. iOS shows the dialog the first time.
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    // User declined. Skip silently.
    return;
  }

  // Android needs a notification channel; iOS doesn't.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
    });
  }

  // Try to get the EAS projectId. Missing in pre-EAS-init projects — log and bail in that
  // case so we don't crash, but push will start working once `eas init` runs and the
  // projectId lands in app.json.
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as any).easConfig?.projectId;

  if (!projectId) {
    console.warn(
      '[push] No EAS projectId in app config; skipping token registration. Run `eas init` to enable push.',
    );
    return;
  }

  try {
    const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenResponse.data;
    await supabase.from('profiles').update({ expo_push_token: token }).eq('id', userID);
  } catch (e) {
    console.warn('[push] Failed to register token', e);
  }
}
