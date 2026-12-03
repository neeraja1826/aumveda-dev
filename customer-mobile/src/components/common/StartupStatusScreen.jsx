import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../../theme/colors';

const AUMVEDA_LOGO = require('../../../assets/aumveda-auth-logo.jpg');

export default function StartupStatusScreen({
  type = 'error',
  detail = '',
  onRetry,
}) {
  const isOffline = type === 'offline';
  const cleanDetail = typeof detail === 'string' ? detail.trim() : '';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <View style={styles.brandRow}>
          <View style={styles.logoWrap}>
            <Image
              source={AUMVEDA_LOGO}
              style={styles.logoImage}
              resizeMode="cover"
            />
          </View>
          <Text style={styles.brandName}>AUMVEDA</Text>
        </View>

        <View style={styles.card}>
          <View
            style={[
              styles.iconCircle,
              isOffline ? styles.offlineIconCircle : styles.errorIconCircle,
            ]}
          >
            <Ionicons
              name={isOffline ? 'cloud-offline-outline' : 'alert-circle-outline'}
              size={34}
              color={isOffline ? colors.primary : colors.danger}
            />
          </View>

          <Text style={styles.title}>
            {isOffline ? 'No Internet Connection' : 'Something went wrong'}
          </Text>

          <Text style={styles.message}>
            {isOffline
              ? 'Please check your internet connection\nand try again.'
              : "We couldn't load the app.\nPlease try again."}
          </Text>

          {!isOffline && Boolean(cleanDetail) && (
            <View style={styles.detailBox}>
              <Text style={styles.detailText}>{cleanDetail}</Text>
            </View>
          )}

          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.85}
            style={styles.retryButton}
            onPress={onRetry}
          >
            <Ionicons name="refresh" size={18} color={colors.white} />
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  brandRow: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoWrap: {
    width: 60,
    height: 60,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#FEF3ED',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandName: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 2.8,
    color: colors.primary,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: 'center',
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  offlineIconCircle: {
    backgroundColor: colors.sageLight,
  },
  errorIconCircle: {
    backgroundColor: '#FBEAE8',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
    textAlign: 'center',
    marginBottom: 10,
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  detailBox: {
    width: '100%',
    backgroundColor: '#FBEAE8',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 20,
  },
  detailText: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.danger,
    textAlign: 'center',
  },
  retryButton: {
    width: '100%',
    minHeight: 50,
    borderRadius: 12,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  retryButtonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
});
