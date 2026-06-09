import { Tabs } from 'expo-router';
import { Compass, Orbit, User, Users } from 'lucide-react-native';
import { Colors } from '@/src/constants/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.accent,
        tabBarInactiveTintColor: Colors.inkSoft,
        tabBarStyle: { backgroundColor: Colors.surface, borderTopColor: Colors.divider },
      }}>
      <Tabs.Screen
        name="discover"
        options={{
          title: 'Discover',
          tabBarIcon: ({ color }) => <Compass color={color} size={22} strokeWidth={1.75} />,
        }}
      />
      <Tabs.Screen
        name="connections"
        options={{
          title: 'Friends',
          tabBarIcon: ({ color }) => <Users color={color} size={22} strokeWidth={1.75} />,
        }}
      />
      <Tabs.Screen
        name="circles"
        options={{
          title: 'Circles',
          tabBarIcon: ({ color }) => <Orbit color={color} size={22} strokeWidth={1.75} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'You',
          tabBarIcon: ({ color }) => <User color={color} size={22} strokeWidth={1.75} />,
        }}
      />
    </Tabs>
  );
}
