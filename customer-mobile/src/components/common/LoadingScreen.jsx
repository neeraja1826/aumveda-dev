import React from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors } from '../../theme/colors';

const AUMVEDA_LOGO = require('../../../assets/aumveda-auth-logo.jpg');

export default function LoadingScreen({
  text = 'Loading...',
}) {
  return (
    <View style={styles.container}>
      <View style={styles.logoCard}>
        <Image
          source={AUMVEDA_LOGO}
          style={styles.logoImage}
          resizeMode="cover"
        />
      </View>

      <Text style={styles.brand}>AUMVEDA</Text>
      <Text style={styles.subtitle}>AYURVEDIC WELLNESS</Text>

      <ActivityIndicator
        size="large"
        color={colors.primary}
        style={styles.spinner}
      />

      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    paddingHorizontal: 28,
  },
  logoCard: {
    width: 80,
    height: 80,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#FEF3ED',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brand: {
    marginTop: 18,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 3,
    color: colors.primary,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: colors.textSecondary,
  },
  spinner: {
    marginTop: 26,
  },
  text: {
    marginTop: 12,
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
});
