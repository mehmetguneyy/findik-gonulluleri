import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { registerForPushNotificationsAsync } from './src/services/notificationService';

import LoginScreen from './src/screens/LoginScreen';
import WalletScreen from './src/screens/WalletScreen';
import AnnouncementsScreen from './src/screens/AnnouncementsScreen';
import { COLORS } from './src/theme/colors';

const Tab = createBottomTabNavigator();

function MainTabs({ role, onLogout }) {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textLight,
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
          marginBottom: 4,
        },
        tabBarStyle: {
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
          paddingTop: 8,
          backgroundColor: COLORS.white,
          borderTopColor: COLORS.border,
        },
        tabBarIcon: ({ focused, color, size }) => {
          const iconName =
            route.name === 'Kasa'
              ? focused ? 'wallet' : 'wallet-outline'
              : focused ? 'megaphone' : 'megaphone-outline';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Kasa">
        {() => <WalletScreen role={role} onLogout={onLogout} />}
      </Tab.Screen>
      <Tab.Screen name="Duyurular">
        {() => <AnnouncementsScreen role={role} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

export default function App() {
  const [role, setRole] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const loadSession = async () => {
      const savedRole = await AsyncStorage.getItem('user_role');
      if (savedRole) {
        setRole(savedRole);
        registerForPushNotificationsAsync(savedRole);
      }
      setCheckingSession(false);
    };
    loadSession();
  }, []);

  const handleLoginSuccess = async (selectedRole) => {
    await AsyncStorage.setItem('user_role', selectedRole);
    setRole(selectedRole);
    registerForPushNotificationsAsync(selectedRole);
  };

  const handleLogout = async () => {
    await AsyncStorage.removeItem('user_role');
    setRole(null);
  };

  if (checkingSession) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      {!role ? (
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      ) : (
        <NavigationContainer>
          <MainTabs role={role} onLogout={handleLogout} />
        </NavigationContainer>
      )}
    </SafeAreaProvider>
  );
}