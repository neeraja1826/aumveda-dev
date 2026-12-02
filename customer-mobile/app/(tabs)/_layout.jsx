import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCart } from '../../src/context/CartContext';

function TabIcon({ name, focused, color, badgeCount }) {
  return (
    <View style={styles.iconContainer}>
      <Ionicons name={name} size={18} color={color} />

      {badgeCount > 0 && (
        <View style={[styles.cartBadge, focused && styles.cartBadgeActive]}>
          <Text
            style={[
              styles.cartBadgeText,
              focused && styles.cartBadgeTextActive,
            ]}
          >
            {badgeCount > 99 ? '99+' : badgeCount}
          </Text>
        </View>
      )}
    </View>
  );
}

export default function TabsLayout() {
  const { cartCount } = useCart();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: '#F5F1E8' },
        tabBarActiveTintColor: '#FFFFFF',
        tabBarInactiveTintColor: '#1F2C22',
        tabBarActiveBackgroundColor: '#1C4821',
        tabBarShowLabel: true,
        tabBarAllowFontScaling: false,
        tabBarStyle: {
          display: 'flex',
          position: 'absolute',
          start: 20,
          end: 20,
          left: 20,
          right: 20,
          bottom: Math.max(insets.bottom, 10),
          backgroundColor: '#FAF4EA',
          borderRadius: 29,
          borderWidth: 1,
          borderTopWidth: 1,
          borderColor: '#EAE1D2',
          borderTopColor: '#EAE1D2',
          height: 58,
          paddingTop: 0,
          paddingBottom: 0,
          paddingHorizontal: 6,
          elevation: 8,
          shadowColor: '#123D2B',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.1,
          shadowRadius: 10,
        },
        tabBarItemStyle: {
          borderRadius: 24,
          overflow: 'hidden',
          marginHorizontal: 2,
          marginVertical: 5,
          paddingHorizontal: 0,
          justifyContent: 'center',
        },
        tabBarIconStyle: {
          marginTop: 0,
          marginBottom: 0,
        },
        tabBarLabel: ({ color, children }) => (
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={[styles.tabLabel, { color }]}
          >
            {children}
          </Text>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name={focused ? 'home' : 'home-outline'}
              focused={focused}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="categories"
        options={{
          title: 'Products',
          tabBarStyle: { display: 'none' },
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name={focused ? 'grid' : 'grid-outline'}
              focused={focused}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="cart"
        options={{
          title: 'Cart',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name={focused ? 'cart' : 'cart-outline'}
              focused={focused}
              color={color}
              badgeCount={cartCount}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name={focused ? 'person' : 'person-outline'}
              focused={focused}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabLabel: {
    fontFamily: 'InterMedium',
    fontSize: 10,
    lineHeight: 13,
    marginTop: 2,
    width: '100%',
    textAlign: 'center',
  },
  iconContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadge: {
    position: 'absolute',
    top: -5,
    right: -11,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#1C4821',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.2,
    borderColor: '#FAF4EA',
  },
  cartBadgeActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#1C4821',
  },
  cartBadgeText: {
    color: '#FFFFFF',
    fontFamily: 'InterSemiBold',
    fontSize: 9,
    fontWeight: '700',
    textAlign: 'center',
  },
  cartBadgeTextActive: {
    color: '#1C4821',
  },
});
