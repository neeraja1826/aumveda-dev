import React, { useCallback, useEffect, useState, useMemo } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
  Alert,
  Linking,
  ActivityIndicator,
  Platform,
  AppState,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { getAddresses } from '../../services/addressService';
import { getCustomerNotifications } from '../../services/notificationService';
import { formatLocationPlace } from '../../services/locationService';
import { getBrandingSettings } from '../../services/homeService';

const LOCATION_STORAGE_KEY = '@aumveda_selected_location';
const LOCATION_PLACEHOLDER = 'Select location';

// Curated distinct pastel gradient palettes for categories when selected
export const CATEGORY_PASTEL_THEMES = [
  // 0: Fresh Mint & Sage (All / Ayurvedic General)
  {
    headerGradient: ['#EAF5EB', '#DEEFE0', '#D3E7D5'],
    headerBorder: '#B8D8BF',
    statusBarColor: '#EAF5EB',
    cardGradient: ['#FFFFFF', '#E3F4E5'],
    cardBorder: '#2E7D32',
    accent: '#123D2B',
    screenBackground: '#F4F8F4',
    accentLight: '#E5F2E7',
    badgeBg: '#E0F2E3',
  },
  // 1: Pastel Peach & Blossom (Skin Care / Face / Glow)
  {
    headerGradient: ['#FFF1EE', '#FDE4DE', '#FBD6CD'],
    headerBorder: '#F6BFAF',
    statusBarColor: '#FFF1EE',
    cardGradient: ['#FFFFFF', '#FEE9E4'],
    cardBorder: '#E06D53',
    accent: '#8C3827',
    screenBackground: '#FFF7F5',
    accentLight: '#FDE8E3',
    badgeBg: '#FDE4DE',
  },
  // 2: Pastel Lavender & Lilac (Hair Care / Scalp / Oils)
  {
    headerGradient: ['#F7F1FD', '#EDE1F8', '#E2D0F6'],
    headerBorder: '#CFBEEC',
    statusBarColor: '#F7F1FD',
    cardGradient: ['#FFFFFF', '#EFE7F8'],
    cardBorder: '#7E57C2',
    accent: '#48256E',
    screenBackground: '#FAF6FD',
    accentLight: '#EFE6F7',
    badgeBg: '#EDE1F8',
  },
  // 3: Warm Honey & Saffron (Health / Digestion / Immunity)
  {
    headerGradient: ['#FFF8EB', '#FFF0D4', '#FDE5B6'],
    headerBorder: '#F7D48E',
    statusBarColor: '#FFF8EB',
    cardGradient: ['#FFFFFF', '#FFF1D6'],
    cardBorder: '#794B00',
    accent: '#794B00',
    screenBackground: '#FFFBF2',
    accentLight: '#FEF2DC',
    badgeBg: '#FFF0D4',
  },
  // 4: Soft Seafoam Aqua & Sky (Body & Bath / Personal Care)
  {
    headerGradient: ['#EEF9FA', '#DDF5F6', '#CCEEF2'],
    headerBorder: '#9FDDE2',
    statusBarColor: '#EEF9FA',
    cardGradient: ['#FFFFFF', '#E1F6F8'],
    cardBorder: '#1A8F97',
    accent: '#0C5A60',
    screenBackground: '#F3FAFB',
    accentLight: '#E2F4F6',
    badgeBg: '#DDF5F6',
  },
  // 5: Pastel Matcha & Herbal (Wellness Teas & Infusions)
  {
    headerGradient: ['#F6FAEC', '#EDF7DC', '#E0F2C5'],
    headerBorder: '#C4E698',
    statusBarColor: '#F6FAEC',
    cardGradient: ['#FFFFFF', '#EDF7DD'],
    cardBorder: '#689F38',
    accent: '#3C5C17',
    screenBackground: '#F8FAF2',
    accentLight: '#EDF5DE',
    badgeBg: '#EDF7DC',
  },
  // 6: Pastel Apricot & Amber (Kits & Combos)
  {
    headerGradient: ['#FFF5EB', '#FFEDE0', '#FDE0CB'],
    headerBorder: '#F8C8A3',
    statusBarColor: '#FFF5EB',
    cardGradient: ['#FFFFFF', '#FFEDE0'],
    cardBorder: '#E67E22',
    accent: '#894615',
    screenBackground: '#FFF7F0',
    accentLight: '#FDEEE2',
    badgeBg: '#FFEDE0',
  },
  // 7: Pastel Rose Quartz & Blush (Women Care / Feminine Wellness)
  {
    headerGradient: ['#FFF0F5', '#FDE2EC', '#FCD2E2'],
    headerBorder: '#F6B5CF',
    statusBarColor: '#FFF0F5',
    cardGradient: ['#FFFFFF', '#FDE8F1'],
    cardBorder: '#D84A78',
    accent: '#9C1D4A',
    screenBackground: '#FFF4F8',
    accentLight: '#FDE6F0',
    badgeBg: '#FDE2EC',
  },
];

export function getCategoryPastelTheme(categoryName = '', index = 0) {
  const norm = (categoryName || '').toLowerCase().trim();

  if (!norm || norm === 'all') {
    return CATEGORY_PASTEL_THEMES[0];
  }
  // Women Care / Feminine Wellness - must be checked before generic personal care
  if (
    norm.includes('women') ||
    norm.includes('woman') ||
    norm.includes('female') ||
    norm.includes('fem') ||
    norm.includes('period') ||
    norm.includes('intimate') ||
    norm.includes('maternity')
  ) {
    return CATEGORY_PASTEL_THEMES[7];
  }
  if (
    norm.includes('skin') ||
    norm.includes('face') ||
    norm.includes('glow') ||
    norm.includes('beauty')
  ) {
    return CATEGORY_PASTEL_THEMES[1];
  }
  if (
    norm.includes('hair') ||
    norm.includes('scalp') ||
    norm.includes('oil') ||
    norm.includes('spa')
  ) {
    return CATEGORY_PASTEL_THEMES[2];
  }
  if (
    norm.includes('health') ||
    norm.includes('digest') ||
    norm.includes('immunit')
  ) {
    return CATEGORY_PASTEL_THEMES[3];
  }
  if (
    norm.includes('personal') ||
    norm.includes('body') ||
    norm.includes('bath') ||
    norm.includes('wash') ||
    norm.includes('hygiene') ||
    norm.includes('soap')
  ) {
    return CATEGORY_PASTEL_THEMES[4];
  }
  if (
    norm.includes('tea') ||
    norm.includes('wellness') ||
    norm.includes('beverage')
  ) {
    return CATEGORY_PASTEL_THEMES[5];
  }
  if (
    norm.includes('combo') ||
    norm.includes('kit') ||
    norm.includes('bundle')
  ) {
    return CATEGORY_PASTEL_THEMES[6];
  }

  return CATEGORY_PASTEL_THEMES[index % CATEGORY_PASTEL_THEMES.length];
}

// Doodle icon selector based on category name
function CategoryDoodleIcon({
  name = '',
  isSelected = false,
  size = 21,
  selectedColor = '#123D2B',
}) {
  const normalized = name.toLowerCase().trim();
  const iconColor = isSelected ? selectedColor : '#716F68';

  if (!normalized || normalized === 'all') {
    return <MaterialCommunityIcons name="leaf" size={size} color={iconColor} />;
  }

  // Women Care: Floral tulip icon
  if (
    normalized.includes('women') ||
    normalized.includes('woman') ||
    normalized.includes('female') ||
    normalized.includes('fem') ||
    normalized.includes('period') ||
    normalized.includes('intimate')
  ) {
    return (
      <MaterialCommunityIcons
        name="flower-tulip-outline"
        size={size}
        color={iconColor}
      />
    );
  }

  if (
    normalized.includes('health') ||
    normalized.includes('digest') ||
    normalized.includes('immunit') ||
    normalized.includes('ayurveda')
  ) {
    return (
      <MaterialCommunityIcons
        name="mortar-pestle-plus"
        size={size}
        color={iconColor}
      />
    );
  }

  if (
    normalized.includes('skin') ||
    normalized.includes('face') ||
    normalized.includes('glow')
  ) {
    return (
      <MaterialCommunityIcons
        name="face-woman-outline"
        size={size}
        color={iconColor}
      />
    );
  }

  if (normalized.includes('hair')) {
    return (
      <MaterialCommunityIcons
        name="spa-outline"
        size={size}
        color={iconColor}
      />
    );
  }

  // Personal Care: Clean wash icon (avoid bare 'care' check)
  if (
    normalized.includes('personal') ||
    normalized.includes('body') ||
    normalized.includes('bath') ||
    normalized.includes('wash') ||
    normalized.includes('hygiene')
  ) {
    return (
      <MaterialCommunityIcons
        name="hand-wash-outline"
        size={size}
        color={iconColor}
      />
    );
  }

  if (
    normalized.includes('tea') ||
    normalized.includes('wellness') ||
    normalized.includes('beverage')
  ) {
    return (
      <MaterialCommunityIcons
        name="tea-outline"
        size={size}
        color={iconColor}
      />
    );
  }

  if (
    normalized.includes('oil') ||
    normalized.includes('essential')
  ) {
    return (
      <MaterialCommunityIcons
        name="bottle-tonic-plus-outline"
        size={size}
        color={iconColor}
      />
    );
  }

  return (
    <MaterialCommunityIcons
      name="spa-outline"
      size={size}
      color={iconColor}
    />
  );
}

export default function HomeHeader({
  categories = [],
  selectedCategoryId = 'all',
  onSelectCategory,
}) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { cartCount } = useCart();
  const { token, isAuthenticated } = useAuth();
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [locationText, setLocationText] = useState(LOCATION_PLACEHOLDER);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [logoUrl, setLogoUrl] = useState(null);
  const [logoVersion, setLogoVersion] = useState(1);

  useEffect(() => {
    let isMounted = true;

    const loadBranding = async () => {
      try {
        const branding = await getBrandingSettings();
        const databaseLogoUrl =
          typeof branding?.logo_url === 'string'
            ? branding.logo_url.trim()
            : '';

        if (isMounted && databaseLogoUrl) {
          setLogoUrl(databaseLogoUrl);
          setLogoVersion(branding.branding_version || 1);
        }
      } catch (error) {
        console.error('Failed to load customer app branding:', error);
      }
    };

    void loadBranding();

    return () => {
      isMounted = false;
    };
  }, []);
  const versionedLogoUrl = logoUrl
    ? `${logoUrl}${logoUrl.includes('?') ? '&' : '?'}v=${logoVersion}`
    : null;

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadSelectedLocation = async () => {
        try {
          const savedLocation = await AsyncStorage.getItem(
            LOCATION_STORAGE_KEY
          );

          if (isActive && savedLocation) {
            setLocationText(savedLocation);
          }
        } catch (error) {
          console.error(
            'Failed to load selected location:',
            error
          );
        }
      };

      loadSelectedLocation();

      return () => {
        isActive = false;
      };
    }, [])
  );

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const refreshUnreadCount = async () => {
        if (!isAuthenticated) {
          if (isActive) setUnreadNotificationCount(0);
          return;
        }

        try {
          const result = await getCustomerNotifications({ limit: 1 });
          if (isActive) {
            setUnreadNotificationCount(result.unreadCount);
          }
        } catch (error) {
          console.error('Failed to load notification count:', error);
        }
      };

      void refreshUnreadCount();
      const intervalId = setInterval(refreshUnreadCount, 30_000);
      const appStateSubscription = AppState.addEventListener(
        'change',
        (state) => {
          if (state === 'active') void refreshUnreadCount();
        }
      );

      return () => {
        isActive = false;
        clearInterval(intervalId);
        appStateSubscription.remove();
      };
    }, [isAuthenticated])
  );

  const isSmallDevice = width < 370;

  const loadSavedAddresses = useCallback(async () => {
    if (!token || !isAuthenticated) {
      setSavedAddresses([]);
      return;
    }

    try {
      setLoadingAddresses(true);

      const response = await getAddresses(token);

      const addresses = Array.isArray(response)
        ? response
        : response?.addresses ?? [];

      setSavedAddresses(addresses);
    } catch (error) {
      console.error('Failed to load saved addresses:', error);
      setSavedAddresses([]);
    } finally {
      setLoadingAddresses(false);
    }
  }, [token, isAuthenticated]);

  useEffect(() => {
    if (showLocationModal && isAuthenticated) {
      void Promise.resolve().then(loadSavedAddresses);
    }
  }, [showLocationModal, isAuthenticated, loadSavedAddresses]);

  // --------------------------------------------------------------------------
  // LOAD SAVED LOCATION OR USER DEFAULT ADDRESS
  // --------------------------------------------------------------------------
  useEffect(() => {
    let isMounted = true;

    const initLocation = async () => {
      try {
        const storedLoc = await AsyncStorage.getItem(LOCATION_STORAGE_KEY);

        if (storedLoc && isMounted) {
          setLocationText(storedLoc);
        }

        if (token) {
          const addresses = await getAddresses(token);

          if (
            isMounted &&
            Array.isArray(addresses) &&
            addresses.length > 0
          ) {
            setSavedAddresses(addresses);

            if (!storedLoc) {
              const defaultAddr =
                addresses.find((a) => a.is_default) || addresses[0];

              const cityState = [
                defaultAddr.city,
                defaultAddr.state,
              ]
                .filter(Boolean)
                .join(', ');

              if (cityState) {
                setLocationText(cityState);
                await AsyncStorage.setItem(
                  LOCATION_STORAGE_KEY,
                  cityState
                );
              }
            }
          }
        }
      } catch (err) {
        console.log(
          'Error initializing location in HomeHeader:',
          err
        );
      }
    };

    initLocation();

    return () => {
      isMounted = false;
    };
  }, [token]);

  // --------------------------------------------------------------------------
  // DETECT CURRENT LOCATION
  // --------------------------------------------------------------------------
  const handleSetCurrentLocation = async () => {
    try {
      setDetectingLocation(true);

      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        Alert.alert(
          'Location Permission Required',
          'Allow location access to detect your current delivery location.',
          [
            {
              text: 'Cancel',
              style: 'cancel',
            },
            {
              text: 'Open App Settings',
              onPress: () => Linking.openSettings(),
            },
          ]
        );

        return;
      }

      const servicesEnabled =
        await Location.hasServicesEnabledAsync();

      if (!servicesEnabled) {
        if (Platform.OS === 'android') {
          await Linking.sendIntent(
            'android.settings.LOCATION_SOURCE_SETTINGS'
          );
          return;
        }

        Alert.alert(
          'Location Is Turned Off',
          'Turn on Location Services in Settings > Privacy & Security > Location Services, then try again.'
        );

        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const places = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      const place = places?.[0];

      if (!place) {
        Alert.alert(
          'Address Not Found',
          'Could not find an address for your current coordinates.'
        );
        return;
      }

      const detectedLocation =
        formatLocationPlace(place).address;

      if (!detectedLocation) {
        Alert.alert(
          'Address Not Found',
          'Could not determine your city and state.'
        );
        return;
      }

      setLocationText(detectedLocation);

      await AsyncStorage.setItem(
        LOCATION_STORAGE_KEY,
        detectedLocation
      );

      setShowLocationModal(false);
    } catch (error) {
      console.error(
        'GPS location detection failed:',
        error
      );

      Alert.alert(
        'Unable to Detect Location',
        'Could not detect your location. Check that device location is enabled, then try again or choose a saved address.'
      );
    } finally {
      setDetectingLocation(false);
    }
  };

  // --------------------------------------------------------------------------
  // CATEGORIES LIST PREPARATION
  // --------------------------------------------------------------------------
  const categoryItems = useMemo(() => {
    const allPill = {
      id: 'all',
      name: 'All',
    };

    if (!Array.isArray(categories) || categories.length === 0) {
      return [
        allPill,
        { id: 'health-care', name: 'Health Care' },
        { id: 'skin-care', name: 'Skin Care' },
        { id: 'hair-care', name: 'Hair Care' },
        { id: 'women-care', name: 'Women Care' },
        { id: 'personal-care', name: 'Personal Care' },
        { id: 'wellness-teas', name: 'Wellness Teas' },
        { id: 'essential-oils', name: 'Essential Oils' },
      ];
    }

    const unique = [allPill];

    categories.forEach((cat) => {
      if (
        cat?.name &&
        !unique.some(
          (u) =>
            u.name?.toLowerCase() ===
            cat.name?.toLowerCase()
        )
      ) {
        unique.push({
          id: String(cat.id || cat.slug || cat.name),
          name: cat.name,
          slug: cat.slug,
        });
      }
    });

    return unique;
  }, [categories]);

  // Determine active theme based on selected category so the whole header adapts
  const activeCategory = useMemo(() => {
    if (!selectedCategoryId || selectedCategoryId === 'all') {
      return { id: 'all', name: 'All' };
    }
    return (
      categoryItems.find(
        (c) => String(c.id) === String(selectedCategoryId)
      ) || { id: selectedCategoryId, name: '' }
    );
  }, [categoryItems, selectedCategoryId]);

  const activeTheme = useMemo(() => {
    const catIndex = categoryItems.findIndex(
      (c) => String(c.id) === String(selectedCategoryId)
    );
    return getCategoryPastelTheme(
      activeCategory?.name || '',
      catIndex >= 0 ? catIndex : 0
    );
  }, [categoryItems, selectedCategoryId, activeCategory]);

  // --------------------------------------------------------------------------
  // UI
  // --------------------------------------------------------------------------
  return (
    <LinearGradient
      colors={activeTheme.headerGradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={[
        styles.gradientContainer,
        { borderColor: activeTheme.headerBorder },
      ]}
    >
      <StatusBar style="dark" />

      {/* TOP BAR: LOGO & LOCATION + WISHLIST, CART & NOTIFICATIONS */}
      <View style={styles.topRow}>
        {/* LEFT COLUMN: LOGO AND LOCATION */}
        <View style={styles.leftCol}>
          <Pressable
            onPress={() => router.push('/')}
            style={({ pressed }) => [
              styles.brandLogoRow,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Aumveda Home"
          >
            <Image
              source={
                versionedLogoUrl
                  ? { uri: versionedLogoUrl }
                  : require('../../../assets/aumveda-auth-logo.jpg')
              }
              style={styles.logoImage}
              resizeMode="contain"
            />
          </Pressable>

          {/* LOCATION SELECTOR */}
          <Pressable
            onPress={() => setShowLocationModal(true)}
            style={({ pressed }) => [
              styles.locationRow,
              pressed && styles.locationPressed,
            ]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Location: ${locationText}. Tap to change`}
          >
            <Ionicons
              name="location-sharp"
              size={15}
              color="#123D2B"
              style={styles.locationPin}
            />

            <Text
              style={styles.locationText}
              numberOfLines={1}
            >
              {locationText}
            </Text>

            <Ionicons
              name="chevron-down"
              size={12}
              color="#123D2B"
            />
          </Pressable>
        </View>

        {/* RIGHT COLUMN: WISHLIST, CART AND NOTIFICATIONS */}
        <View style={styles.actionButtonsRow}>
          <Pressable
            onPress={() => router.push('/wishlist')}
            style={({ pressed }) => [
              styles.circleButton,
              pressed && styles.circleButtonPressed,
            ]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Wishlist"
          >
            <Ionicons
              name="heart-outline"
              size={18}
              color="#123D2B"
            />
          </Pressable>

          <Pressable
            onPress={() => router.push('/cart')}
            style={({ pressed }) => [
              styles.circleButton,
              pressed && styles.circleButtonPressed,
            ]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Cart with ${cartCount} items`}
          >
            <Ionicons
              name="cart-outline"
              size={19}
              color="#123D2B"
            />

            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>
                {cartCount > 99 ? '99+' : cartCount || 0}
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push('/notifications')}
            style={({ pressed }) => [
              styles.circleButton,
              pressed && styles.circleButtonPressed,
            ]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={
              unreadNotificationCount > 0
                ? `Notifications, ${unreadNotificationCount} unread`
                : 'Notifications'
            }
          >
            <Ionicons
              name="notifications-outline"
              size={18}
              color="#123D2B"
            />

            {unreadNotificationCount > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationBadgeText}>
                  {unreadNotificationCount > 99
                    ? '99+'
                    : unreadNotificationCount}
                </Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      {/* SEARCH ROW */}
      <View style={styles.searchRow}>
        <Pressable
          onPress={() => router.push('/search')}
          style={({ pressed }) => [
            styles.searchBar,
            pressed && styles.searchBarPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Search Ayurvedic products"
        >
          <Ionicons
            name="search-outline"
            size={17}
            color="#123D2B"
          />

          <Text
            style={styles.searchPlaceholder}
            numberOfLines={1}
          >
            Search for Ayurvedic products...
          </Text>
        </Pressable>

        {/* HERBAL TEAS PROMO */}
        {!isSmallDevice && (
          <Pressable
            onPress={() => {
              if (onSelectCategory) {
                const teaCat = categories.find((c) =>
                  c?.name?.toLowerCase().includes('tea')
                );

                if (teaCat) {
                  onSelectCategory(teaCat);
                  return;
                }
              }

              router.push({
                pathname: '/(tabs)/categories',
                params: {
                  categoryName: 'Wellness Teas',
                },
              });
            }}
            style={({ pressed }) => [
              styles.miniPromoChip,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Aumveda Herbal Teas"
          >
            <View style={styles.miniPromoTextCol}>
              <Text style={styles.miniPromoEyebrow}>
                AUMVEDA
              </Text>

              <Text style={styles.miniPromoTitle}>
                Herbal{'\n'}Teas
              </Text>
            </View>

            <View style={styles.miniPromoImageWrap}>
              <Image
                source={require('../../../assets/herbal-tea-cup.jpg')}
                style={styles.miniPromoThumb}
                resizeMode="cover"
              />

              <Ionicons
                name="chevron-forward"
                size={11}
                color="#123D2B"
                style={styles.miniPromoArrow}
              />
            </View>
          </Pressable>
        )}
      </View>

      {/* CATEGORIES WITH DIFFERENT PASTEL GRADIENT SELECTION */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoriesScroll}
      >
        {categoryItems.map((cat, index) => {
          const isSelected =
            String(cat.id) === String(selectedCategoryId);

          const isAll = cat.id === 'all';
          const pastelTheme = getCategoryPastelTheme(cat.name, index);

          return (
            <Pressable
              key={cat.id}
              onPress={() => {
                if (onSelectCategory) {
                  onSelectCategory(cat);
                } else if (!isAll) {
                  router.push({
                    pathname: '/(tabs)/categories',
                    params: {
                      categoryId: String(cat.id),
                      categoryName: cat.name,
                    },
                  });
                }
              }}
              style={({ pressed }) => [
                styles.categoryCard,
                pressed && styles.categoryCardPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Category ${cat.name}`}
            >
              {isSelected ? (
                <LinearGradient
                  colors={pastelTheme.cardGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={[
                    styles.categoryCardInner,
                    styles.categoryCardSelectedGradient,
                    { borderColor: pastelTheme.cardBorder },
                  ]}
                >
                  <View style={styles.doodleWrap}>
                    <CategoryDoodleIcon
                      name={cat.name}
                      isSelected={true}
                      selectedColor={pastelTheme.accent}
                      size={isAll ? 23 : 21}
                    />
                  </View>

                  <Text
                    style={[
                      styles.categoryName,
                      styles.categoryNameSelected,
                      { color: pastelTheme.accent },
                    ]}
                    numberOfLines={2}
                  >
                    {cat.name}
                  </Text>

                  <View
                    style={[
                      styles.activeUnderline,
                      { backgroundColor: pastelTheme.accent },
                    ]}
                  />
                </LinearGradient>
              ) : (
                <View style={styles.categoryCardInner}>
                  <View style={styles.doodleWrap}>
                    <CategoryDoodleIcon
                      name={cat.name}
                      isSelected={false}
                      size={isAll ? 23 : 21}
                    />
                  </View>

                  <Text
                    style={styles.categoryName}
                    numberOfLines={2}
                  >
                    {cat.name}
                  </Text>

                  <View style={styles.inactiveUnderlinePlaceholder} />
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* LOCATION SELECTION MODAL */}
      <Modal
        visible={showLocationModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLocationModal(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setShowLocationModal(false)}
          />

          <View style={styles.modalContent}>
            {/* MODAL HEADER */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleRow}>
                <Ionicons
                  name="location"
                  size={20}
                  color="#123D2B"
                />

                <Text style={styles.modalTitle}>
                  Select Delivery Location
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setShowLocationModal(false)}
                hitSlop={10}
                style={styles.modalCloseBtn}
              >
                <Ionicons
                  name="close"
                  size={20}
                  color="#666"
                />
              </TouchableOpacity>
            </View>

            {/* SAVED ADDRESSES */}
            {isAuthenticated && (
              <View style={styles.savedAddressesSection}>
                <Text style={styles.savedAddressesTitle}>
                  Saved Addresses
                </Text>

                {loadingAddresses ? (
                  <ActivityIndicator color="#123D2B" />
                ) : savedAddresses.length > 0 ? (
                  savedAddresses.map((address) => (
                    <TouchableOpacity
                      key={address.id}
                      style={styles.savedAddressItem}
                      activeOpacity={0.7}
                      onPress={() => {
                        const formattedLocation = [
                          address.city,
                          address.state,
                          address.postal_code,
                        ]
                          .filter(Boolean)
                          .join(', ');

                        setLocationText(
                          formattedLocation ||
                            address.address_line1 ||
                            LOCATION_PLACEHOLDER
                        );

                        setShowLocationModal(false);
                      }}
                    >
                      <Ionicons
                        name="location-outline"
                        size={17}
                        color="#123D2B"
                      />

                      <View style={styles.savedAddressText}>
                        <Text style={styles.savedAddressName}>
                          {address.recipient_name ||
                            address.label ||
                            'Saved Address'}
                          {address.is_default ? ' · Default' : ''}
                        </Text>

                        <Text
                          style={styles.savedAddressDescription}
                          numberOfLines={2}
                        >
                          {[
                            address.address_line1,
                            address.address_line2,
                            address.city,
                            address.state,
                            address.postal_code,
                          ]
                            .filter(Boolean)
                            .join(', ')}
                        </Text>
                      </View>

                      <Ionicons
                        name="chevron-forward"
                        size={17}
                        color="#888"
                      />
                    </TouchableOpacity>
                  ))
                ) : (
                  <Text style={styles.noSavedAddresses}>
                    No saved addresses yet.
                  </Text>
                )}
              </View>
            )}

            {/* CURRENT LOCATION OPTION */}
            <TouchableOpacity
              style={[
                styles.addressOptionItem,
                detectingLocation && { opacity: 0.7 },
              ]}
              onPress={handleSetCurrentLocation}
              activeOpacity={0.7}
              disabled={detectingLocation}
            >
              <View style={styles.optionIconCircle}>
                {detectingLocation ? (
                  <ActivityIndicator
                    size="small"
                    color="#123D2B"
                  />
                ) : (
                  <Ionicons
                    name="navigate"
                    size={17}
                    color="#123D2B"
                  />
                )}
              </View>

              <View style={styles.optionTextCol}>
                <Text style={styles.optionLabel}>
                  {detectingLocation
                    ? 'Detecting location...'
                    : 'Use my current location'}
                </Text>

                <Text
                  style={styles.optionSub}
                  numberOfLines={1}
                >
                  {detectingLocation
                    ? 'Please wait'
                    : locationText !== LOCATION_PLACEHOLDER
                      ? locationText
                      : 'Detect your current delivery location'}
                </Text>
              </View>

              {!detectingLocation &&
                locationText !== LOCATION_PLACEHOLDER && (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color="#123D2B"
                  />
                )}
            </TouchableOpacity>

            {/* ADD OR MANAGE ADDRESSES */}
            <TouchableOpacity
              style={styles.addAddressBtn}
              onPress={() => {
                setShowLocationModal(false);

                router.push(
                  isAuthenticated
                    ? '/address'
                    : '/(auth)/login'
                );
              }}
              activeOpacity={0.8}
            >
              <Ionicons
                name="add-circle-outline"
                size={19}
                color="#123D2B"
              />

              <Text style={styles.addAddressText}>
                {isAuthenticated
                  ? 'Add or Manage Addresses'
                  : 'Sign In to View Saved Addresses'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

// --------------------------------------------------------------------------
// STYLES
// --------------------------------------------------------------------------
const styles = StyleSheet.create({
  gradientContainer: {
    width: '100%',
    paddingTop: 4,
    paddingBottom: 10,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    borderWidth: 0.5,
    borderColor: '#B8D8BF',
    shadowColor: '#123D2B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },

  /* TOP ROW */
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 8,
  },

  leftCol: {
    flex: 1,
    marginRight: 12,
  },

  brandLogoRow: {
    alignSelf: 'flex-start',
    marginBottom: 2,
  },

  logoImage: {
    width: 48,
    height: 38,
    transform: [{ scale: 1.5 }],
  },

  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 1,
    paddingVertical: 1,
  },

  locationPressed: {
    opacity: 0.65,
  },

  locationPin: {
    marginRight: 4,
  },

  locationText: {
    fontFamily: 'InterSemiBold',
    fontSize: 12.5,
    color: '#123D2B',
    marginRight: 4,
    maxWidth: 200,
  },

  /* RIGHT ACTION BUTTONS */
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },

  circleButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#123D2B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    position: 'relative',
  },

  circleButtonPressed: {
    transform: [{ scale: 0.94 }],
    backgroundColor: '#F5F5F0',
  },

  cartBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: '#173F1D',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },

  cartBadgeText: {
    color: '#FFFFFF',
    fontFamily: 'InterSemiBold',
    fontSize: 8.5,
    fontWeight: '800',
    textAlign: 'center',
  },

  notificationBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: '#B85C5C',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },

  notificationBadgeText: {
    color: '#FFFFFF',
    fontFamily: 'InterSemiBold',
    fontSize: 8.5,
    fontWeight: '800',
    textAlign: 'center',
  },

  pressed: {
    opacity: 0.75,
  },

  /* SEARCH ROW */
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 10,
  },

  searchBar: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
    shadowColor: '#123D2B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },

  searchBarPressed: {
    backgroundColor: '#FAF9F4',
  },

  searchPlaceholder: {
    flex: 1,
    fontFamily: 'InterRegular',
    fontSize: 12,
    color: '#716F68',
  },

  miniPromoChip: {
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#8BC399',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 8,
    paddingRight: 5,
    gap: 5,
  },

  miniPromoTextCol: {
    justifyContent: 'center',
  },

  miniPromoEyebrow: {
    fontFamily: 'InterSemiBold',
    fontSize: 6.5,
    letterSpacing: 0.8,
    color: '#D9A52E',
    fontWeight: '800',
  },

  miniPromoTitle: {
    fontFamily: 'InterSemiBold',
    fontSize: 9.5,
    lineHeight: 11,
    color: '#123D2B',
    fontWeight: '700',
  },

  miniPromoImageWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },

  miniPromoThumb: {
    width: 25,
    height: 25,
    borderRadius: 12.5,
  },

  miniPromoArrow: {
    marginLeft: -1,
  },

  /* CATEGORIES */
  categoriesScroll: {
    paddingHorizontal: 12,
    gap: 6,
    alignItems: 'center',
  },

  categoryCard: {
    minWidth: 62,
    maxWidth: 78,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  categoryCardInner: {
    width: '100%',
    paddingHorizontal: 7,
    paddingTop: 5,
    paddingBottom: 4,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },

  categoryCardSelectedGradient: {
    shadowColor: '#123D2B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },

  categoryCardPressed: {
    transform: [{ scale: 0.95 }],
  },

  doodleWrap: {
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },

  categoryName: {
    fontFamily: 'InterMedium',
    fontSize: 10.5,
    lineHeight: 12.5,
    color: '#716F68',
    textAlign: 'center',
    fontWeight: '500',
  },

  categoryNameSelected: {
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
  },

  activeUnderline: {
    width: 20,
    height: 2.5,
    borderRadius: 2,
    marginTop: 3,
  },

  inactiveUnderlinePlaceholder: {
    width: 20,
    height: 2.5,
    marginTop: 3,
  },

  /* LOCATION MODAL */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },

  modalBackdrop: {
    flex: 1,
  },

  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32,
    maxHeight: '75%',
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EBEBEB',
  },

  modalHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  modalTitle: {
    fontFamily: 'InterSemiBold',
    fontSize: 16,
    color: '#123D2B',
    fontWeight: '700',
  },

  modalCloseBtn: {
    padding: 4,
  },

  savedAddressesSection: {
    marginBottom: 16,
  },

  savedAddressesTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#222',
    marginBottom: 8,
  },

  savedAddressItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
  },

  savedAddressText: {
    flex: 1,
  },

  savedAddressName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#222',
    marginBottom: 3,
  },

  savedAddressDescription: {
    fontSize: 12,
    lineHeight: 17,
    color: '#666',
  },

  noSavedAddresses: {
    fontSize: 12,
    color: '#777',
    paddingVertical: 8,
  },

  addressOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAF7',
    marginBottom: 10,
    gap: 12,
  },

  optionIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8F2E7',
    alignItems: 'center',
    justifyContent: 'center',
  },

  optionTextCol: {
    flex: 1,
  },

  optionLabel: {
    fontFamily: 'InterSemiBold',
    fontSize: 13,
    color: '#123D2B',
    fontWeight: '600',
  },

  optionSub: {
    fontFamily: 'InterRegular',
    fontSize: 11.5,
    color: '#716F68',
    marginTop: 1,
  },

  savedSection: {
    marginTop: 10,
    marginBottom: 8,
  },

  savedSectionTitle: {
    fontFamily: 'InterSemiBold',
    fontSize: 10.5,
    letterSpacing: 1.2,
    color: '#716F68',
    marginBottom: 8,
  },

  addAddressBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#E8F2E7',
    marginTop: 8,
  },

  addAddressText: {
    fontFamily: 'InterSemiBold',
    fontSize: 13,
    color: '#123D2B',
    fontWeight: '600',
  },
});
