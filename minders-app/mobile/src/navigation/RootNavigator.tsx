import { Ionicons } from '@expo/vector-icons';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { HistoryScreen } from '../screens/HistoryScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { NewsScreen } from '../screens/NewsScreen';
import { PremiumScreen } from '../screens/PremiumScreen';
import { ResultScreen } from '../screens/ResultScreen';
import { SignInScreen } from '../screens/SignInScreen';
import { useAppStore } from '../store/useAppStore';
import { colors } from '../theme';
import type { RootStackParamList, TabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const TAB_ICONS: Record<keyof TabParamList, keyof typeof Ionicons.glyphMap> = {
  Home: 'home',
  Historico: 'time',
  Noticias: 'newspaper',
  Premium: 'ribbon',
};

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.ink,
    card: colors.ink,
    text: colors.text,
    border: colors.lineSoft,
    primary: colors.cyan,
  },
};

function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.cyan,
        tabBarInactiveTintColor: colors.dim,
        tabBarStyle: {
          backgroundColor: colors.ink,
          borderTopColor: colors.lineSoft,
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: '700' },
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={TAB_ICONS[route.name]} size={size - 2} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="Historico" component={HistoryScreen} options={{ title: 'Histórico' }} />
      <Tab.Screen name="Noticias" component={NewsScreen} options={{ title: 'Notícias' }} />
      <Tab.Screen name="Premium" component={PremiumScreen} options={{ title: 'Premium' }} />
    </Tab.Navigator>
  );
}

function Splash() {
  return (
    <View style={styles.splash}>
      <Ionicons name="shield-checkmark" size={40} color={colors.cyan} />
      <Text style={styles.splashName}>Minders</Text>
      <ActivityIndicator color={colors.cyan} style={styles.splashLoader} />
    </View>
  );
}

export function RootNavigator() {
  const { status, bootstrap } = useAppStore();

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  if (status === 'loading') return <Splash />;

  return (
    <NavigationContainer theme={navigationTheme}>
      {status === 'signed-in' ? (
        <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ink } }}>
          <Stack.Screen name="Tabs" component={Tabs} />
          <Stack.Screen name="Result" component={ResultScreen} options={{ animation: 'slide_from_right' }} />
        </Stack.Navigator>
      ) : (
        <SignInScreen />
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', gap: 12 },
  splashName: { color: colors.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  splashLoader: { marginTop: 8 },
});
