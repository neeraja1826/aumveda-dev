import React, { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

export const CATEGORY_PASTEL_PALETTES = [
  { bg: '#FCEEEF', tint: '#F2B8BE', border: '#EED0D3', icon: '#A13A58' }, // Blush Rose (Women Care)
  { bg: '#EFF7E8', tint: '#BCE0A8', border: '#D0E2C4', icon: '#2B5B32' }, // Soft Sage (Wellness)
  { bg: '#F4ECFA', tint: '#CFB4EB', border: '#DDD0EE', icon: '#5E3888' }, // Lavender (Personal Care)
  { bg: '#FDF3E1', tint: '#F0CFA0', border: '#EDD6B4', icon: '#7E5119' }, // Warm Amber (Hair Care)
  { bg: '#FCEEEB', tint: '#F2BEB5', border: '#EDD1CB', icon: '#944335' }, // Blush Peach (Skin Care)
  { bg: '#EDF6E9', tint: '#B4DFAA', border: '#CCE1C5', icon: '#22592E' }, // Mint Sage (Immunity)
  { bg: '#E4F4F6', tint: '#9BD5DE', border: '#B9DDE2', icon: '#145D63' }, // Aqua Mint
  { bg: '#FEF5DA', tint: '#F0D589', border: '#ECD597', icon: '#7A520B' }, // Butter Cream
  { bg: '#E9F0FC', tint: '#AECAF0', border: '#C1D4ED', icon: '#274D86' }, // Soft Sky
  { bg: '#F3EFE4', tint: '#D6CCA8', border: '#D9CEB7', icon: '#554D27' }, // Warm Oat
];

export function getCategoryImagePastel(index = 0, name = '') {
  const norm = String(name || '').toLowerCase();
  if (norm.includes('women') || norm.includes('fem') || norm.includes('matern')) {
    return CATEGORY_PASTEL_PALETTES[0];
  }
  if (norm.includes('well') || norm.includes('tea') || norm.includes('ayur')) {
    return CATEGORY_PASTEL_PALETTES[1];
  }
  if (norm.includes('personal') || norm.includes('body') || norm.includes('bath')) {
    return CATEGORY_PASTEL_PALETTES[2];
  }
  if (norm.includes('hair') || norm.includes('scalp')) {
    return CATEGORY_PASTEL_PALETTES[3];
  }
  if (norm.includes('skin') || norm.includes('face') || norm.includes('glow')) {
    return CATEGORY_PASTEL_PALETTES[4];
  }
  if (norm.includes('immunit') || norm.includes('health') || norm.includes('digest')) {
    return CATEGORY_PASTEL_PALETTES[5];
  }

  const safeIndex = Math.abs(Number(index) || 0);
  return CATEGORY_PASTEL_PALETTES[safeIndex % CATEGORY_PASTEL_PALETTES.length];
}

const CategoryCard = ({ category, index = 0 }) => {
  const router = useRouter();
  const [imageFailed, setImageFailed] = useState(false);

  const categoryName = category?.name || category?.title || 'Category';
  const pastel = getCategoryImagePastel(index, categoryName);
  const hasImage = Boolean(category?.image_url) && !imageFailed;

  const handlePress = () => {
    const categoryId = category?.id ?? category?.category_id;

    if (!categoryId) {
      return;
    }

    router.push({
      pathname: '/(tabs)/categories',
      params: {
        categoryId: String(categoryId),
        categoryName,
      },
    });
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={categoryName}
    >
      <View
        style={[
          styles.medallionOuter,
          {
            backgroundColor: pastel.bg,
            borderColor: pastel.border,
          },
        ]}
      >
        {hasImage ? (
          <>
            <Image
              source={{ uri: category.image_url }}
              style={styles.image}
              resizeMode="cover"
              onError={() => setImageFailed(true)}
            />
            <View
              pointerEvents="none"
              style={[
                styles.pastelTintOverlay,
                { backgroundColor: pastel.tint },
              ]}
            />
          </>
        ) : (
          <View
            style={[
              styles.fallbackContainer,
              { backgroundColor: pastel.bg },
            ]}
          >
            <Ionicons name="leaf" size={28} color={pastel.icon} />
          </View>
        )}

        <View pointerEvents="none" style={styles.innerHighlightRing} />
      </View>

      <Text style={styles.categoryName} numberOfLines={2}>
        {categoryName}
      </Text>
    </Pressable>
  );
};

export default CategoryCard;

const styles = StyleSheet.create({
  card: {
    width: 88,
    alignItems: 'center',
    marginRight: 10,
  },

  cardPressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.9,
  },

  medallionOuter: {
    position: 'relative',
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },

  image: {
    width: '100%',
    height: '100%',
  },

  pastelTintOverlay: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.22,
  },

  innerHighlightRing: {
    position: 'absolute',
    top: 1,
    right: 1,
    bottom: 1,
    left: 1,
    borderRadius: 39,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.72)',
  },

  fallbackContainer: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },

  categoryName: {
    marginTop: 7,
    fontFamily: 'PlayfairSemiBold',
    fontSize: 12,
    lineHeight: 15.5,
    color: '#17321E',
    textAlign: 'center',
  },
});
