import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useCart } from '../context/CartContext';

const HERO_IMAGE = require('../../assets/about/about-hero.jpg');
const COLLECTIONS_IMAGE = require('../../assets/about/about-collections.jpg');
const APPROACH_IMAGE = require('../../assets/about/about-approach.jpg');
const LIFESTYLE_IMAGE = require('../../assets/about/about-lifestyle.jpg');
const PROMISE_IMAGE = require('../../assets/about/about-promise.jpg');

const WHY_ROW_TOP = [
  {
    title: 'Diverse\nProduct Collections',
    icon: 'bag-handle-outline',
  },
  {
    title: 'Multiple\nBrands',
    icon: 'layers-outline',
  },
  {
    title: 'Easy\nDiscovery',
    icon: 'leaf-outline',
  },
];

const WHY_ROW_BOTTOM = [
  {
    title: 'Convenient\nOrder Management',
    icon: 'cube-outline',
  },
  {
    title: 'Customer\nSupport',
    icon: 'headset-outline',
  },
];

function EyebrowRule({ label }) {
  return (
    <View style={styles.eyebrowRow}>
      <Text style={styles.eyebrowText}>{label}</Text>
      <View style={styles.eyebrowLine} />
    </View>
  );
}

export default function About() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { cartCount } = useCart();

  const isCompact = width < 380;

  function handleBackOrHome() {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.push('/(tabs)');
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* =====================================================
          TOP BAR
      ===================================================== */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Pressable
            onPress={handleBackOrHome}
            hitSlop={10}
            style={styles.iconHit}
            accessibilityRole="button"
            accessibilityLabel={router.canGoBack() ? 'Go back' : 'Go to home'}
          >
            <Ionicons
              name={router.canGoBack() ? 'arrow-back' : 'menu-outline'}
              size={22}
              color="#1B2A1E"
            />
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)')}
            style={styles.brandRow}
            accessibilityRole="button"
            accessibilityLabel="AUMVEDA Home"
          >
            <View style={styles.brandEmblem}>
              <Ionicons name="leaf" size={14} color="#2B6B38" />
            </View>
            <Text style={styles.brandWordmark}>AUMVEDA</Text>
            <Text style={styles.brandReg}>®</Text>
          </Pressable>
        </View>

        <View style={styles.topBarRight}>
          <Pressable
            onPress={() => router.push('/search')}
            hitSlop={10}
            style={styles.iconHit}
            accessibilityRole="button"
            accessibilityLabel="Search products"
          >
            <Ionicons name="search-outline" size={20} color="#1B2A1E" />
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/profile')}
            hitSlop={10}
            style={styles.iconHit}
            accessibilityRole="button"
            accessibilityLabel="Profile"
          >
            <Ionicons name="person-outline" size={20} color="#1B2A1E" />
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/cart')}
            hitSlop={10}
            style={styles.cartHit}
            accessibilityRole="button"
            accessibilityLabel={`Cart with ${cartCount} items`}
          >
            <Ionicons name="cart-outline" size={21} color="#1B2A1E" />
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>
                {cartCount > 99 ? '99+' : String(cartCount)}
              </Text>
            </View>
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* =====================================================
            HERO BANNER
        ===================================================== */}
        <View style={styles.heroBanner}>
          <Image
            source={HERO_IMAGE}
            style={styles.heroImage}
            resizeMode="cover"
          />

          <LinearGradient
            colors={[
              '#F5F1E8',
              'rgba(245, 241, 232, 0.96)',
              'rgba(245, 241, 232, 0.72)',
              'rgba(245, 241, 232, 0.05)',
            ]}
            locations={[0, 0.42, 0.56, 0.78]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.heroCopy}>
            <EyebrowRule label="ABOUT AUMVEDA" />

            <Text
              style={[
                styles.heroTitle,
                isCompact && styles.heroTitleCompact,
              ]}
            >
              Everyday Wellness,{'\n'}All in One Place.
            </Text>

            <Text style={styles.heroBody}>
              Discover a wide range of wellness, beauty, personal care and
              lifestyle products for your everyday needs.
            </Text>

            <Pressable
              onPress={() => router.push('/products')}
              style={({ pressed }) => [
                styles.heroCta,
                pressed && styles.heroCtaPressed,
              ]}
              accessibilityRole="button"
            >
              <Text style={styles.heroCtaText}>Explore Our Collections</Text>
              <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        {/* =====================================================
            MORE CHOICES, MORE POSSIBILITIES
        ===================================================== */}
        <View style={styles.collectionsSection}>
          <Image
            source={COLLECTIONS_IMAGE}
            style={styles.collectionsPhoto}
            resizeMode="cover"
          />

          <View style={styles.collectionsCopy}>
            <Text style={styles.kicker}>ABOUT AUMVEDA</Text>
            <Text style={styles.sectionHeading}>
              More Choices, More Possibilities
            </Text>
            <Text style={styles.sectionBody}>
              AUMVEDA is a curated online shopping destination that brings
              together a diverse range of products across wellness, beauty,
              personal care and lifestyle categories.
            </Text>
          </View>
        </View>

        {/* =====================================================
            A BETTER SHOPPING EXPERIENCE
        ===================================================== */}
        <View style={styles.approachCard}>
          <Image
            source={APPROACH_IMAGE}
            style={styles.approachPhoto}
            resizeMode="cover"
          />

          <LinearGradient
            colors={[
              '#EEF2E3',
              '#EEF2E3',
              'rgba(238, 242, 227, 0.85)',
              'rgba(238, 242, 227, 0)',
            ]}
            locations={[0, 0.44, 0.57, 0.72]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.approachCopy}>
            <Text style={styles.kicker}>OUR APPROACH TO QUALITY</Text>
            <Text style={styles.approachTitle}>
              A Better Shopping{'\n'}Experience
            </Text>
            <Text style={styles.approachBody}>
              We focus on a reliable and customer-friendly shopping experience
              with clear product information, trusted brands and a wide
              selection of quality products.
            </Text>
          </View>
        </View>

        {/* =====================================================
            CARE FOR YOU, INSIDE AND OUT
        ===================================================== */}
        <View style={styles.lifestyleSection}>
          <View style={styles.lifestylePhotoWrap}>
            <Image
              source={LIFESTYLE_IMAGE}
              style={styles.lifestylePhoto}
              resizeMode="cover"
            />
          </View>

          <View style={styles.lifestyleCopy}>
            <Text style={styles.kicker}>
              WELLNESS FOR{'\n'}EVERYDAY LIVING
            </Text>
            <Text style={styles.lifestyleHeading}>
              Care for You,{'\n'}Inside and Out
            </Text>
            <Text style={styles.lifestyleBody}>
              From skincare and haircare to personal care, herbal wellness and
              everyday essentials — find products that fit your lifestyle and
              goals.
            </Text>
          </View>
        </View>

        {/* =====================================================
            WHY SHOP WITH AUMVEDA?
        ===================================================== */}
        <View style={styles.whySection}>
          <View style={styles.whyHeaderRow}>
            <View style={styles.whyRule} />
            <Text style={styles.whyHeading}>Why Shop with AUMVEDA?</Text>
            <View style={styles.whyRule} />
          </View>

          <View style={styles.whyGridTop}>
            {WHY_ROW_TOP.map((item) => (
              <View key={item.title} style={styles.whyCardThird}>
                <View style={styles.whyIconPill}>
                  <Ionicons name={item.icon} size={20} color="#1F5D34" />
                </View>
                <Text style={styles.whyCardTitle}>{item.title}</Text>
              </View>
            ))}
          </View>

          <View style={styles.whyGridBottom}>
            {WHY_ROW_BOTTOM.map((item) => (
              <View key={item.title} style={styles.whyCardHalf}>
                <View style={styles.whyIconPill}>
                  <Ionicons name={item.icon} size={20} color="#1F5D34" />
                </View>
                <Text style={styles.whyCardTitle}>{item.title}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* =====================================================
            OUR PROMISE BANNER
        ===================================================== */}
        <View style={styles.promiseBanner}>
          <Image
            source={PROMISE_IMAGE}
            style={styles.promisePhoto}
            resizeMode="cover"
          />

          <LinearGradient
            colors={[
              'rgba(39, 73, 34, 0.02)',
              'rgba(39, 73, 34, 0.45)',
              '#2A4D27',
              '#2A4D27',
            ]}
            locations={[0, 0.36, 0.5, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.promiseContent}>
            <View style={styles.promiseDivider} />
            <View style={styles.promiseTextWrap}>
              <Text style={styles.promiseTitle}>Our Promise</Text>
              <Text style={styles.promiseBody}>
                To make product discovery and online shopping simple, convenient
                and trustworthy, with a focus on quality, transparency and a
                great customer experience.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FAF8F3',
  },

  /* TOP BAR */
  topBar: {
    height: 52,
    paddingHorizontal: 14,
    backgroundColor: '#FAF8F3',
    borderBottomWidth: 1,
    borderBottomColor: '#ECE6DA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  iconHit: {
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },

  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  brandEmblem: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#E7EFE0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },

  brandWordmark: {
    fontFamily: 'PlayfairSemiBold',
    fontSize: 17,
    letterSpacing: 0.8,
    color: '#1B2A1E',
  },

  brandReg: {
    fontFamily: 'InterRegular',
    fontSize: 9,
    color: '#4D5C4C',
    marginLeft: 1,
    marginTop: -6,
  },

  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  cartHit: {
    padding: 4,
    position: 'relative',
  },

  cartBadge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#194D2B',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },

  cartBadgeText: {
    fontFamily: 'InterSemiBold',
    fontSize: 9,
    color: '#FFFFFF',
  },

  /* SCROLL */
  scroll: {
    flex: 1,
  },

  scrollContent: {
    paddingBottom: 28,
  },

  /* HERO */
  heroBanner: {
    position: 'relative',
    minHeight: 236,
    backgroundColor: '#F5F1E8',
    borderBottomWidth: 1,
    borderBottomColor: '#EAE4D6',
    overflow: 'hidden',
    justifyContent: 'center',
  },

  heroImage: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '74%',
    height: '100%',
  },

  heroCopy: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    maxWidth: '64%',
    zIndex: 2,
  },

  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },

  eyebrowText: {
    fontFamily: 'InterSemiBold',
    fontSize: 9.5,
    letterSpacing: 1.5,
    color: '#4B5B4A',
  },

  eyebrowLine: {
    width: 44,
    height: 1,
    backgroundColor: '#98A890',
  },

  heroTitle: {
    fontFamily: 'PlayfairSemiBold',
    fontSize: 25,
    lineHeight: 30,
    color: '#1B2A1E',
    marginBottom: 8,
  },

  heroTitleCompact: {
    fontSize: 22,
    lineHeight: 27,
  },

  heroBody: {
    fontFamily: 'InterRegular',
    fontSize: 11.8,
    lineHeight: 17,
    color: '#465146',
    marginBottom: 14,
  },

  heroCta: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#194D2B',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },

  heroCtaPressed: {
    backgroundColor: '#123A20',
  },

  heroCtaText: {
    fontFamily: 'InterSemiBold',
    fontSize: 11.5,
    color: '#FFFFFF',
  },

  /* MORE CHOICES, MORE POSSIBILITIES */
  collectionsSection: {
    marginTop: 18,
    marginHorizontal: 16,
  },

  collectionsPhoto: {
    width: '100%',
    height: 128,
    borderRadius: 14,
    backgroundColor: '#EAE5D8',
  },

  collectionsCopy: {
    marginTop: 12,
  },

  kicker: {
    fontFamily: 'InterSemiBold',
    fontSize: 9.5,
    letterSpacing: 1.4,
    color: '#5A6859',
    marginBottom: 4,
  },

  sectionHeading: {
    fontFamily: 'PlayfairSemiBold',
    fontSize: 20,
    lineHeight: 25,
    color: '#1B2A1E',
    marginBottom: 6,
  },

  sectionBody: {
    fontFamily: 'InterRegular',
    fontSize: 12.2,
    lineHeight: 18,
    color: '#465146',
  },

  /* A BETTER SHOPPING EXPERIENCE */
  approachCard: {
    marginTop: 18,
    marginHorizontal: 16,
    minHeight: 184,
    borderRadius: 16,
    backgroundColor: '#EEF2E3',
    borderWidth: 1,
    borderColor: '#E1E7D2',
    overflow: 'hidden',
    justifyContent: 'center',
  },

  approachPhoto: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '62%',
    height: '100%',
  },

  approachCopy: {
    padding: 16,
    width: '60%',
    zIndex: 2,
  },

  approachTitle: {
    fontFamily: 'PlayfairSemiBold',
    fontSize: 19,
    lineHeight: 23,
    color: '#1B2A1E',
    marginBottom: 6,
  },

  approachBody: {
    fontFamily: 'InterRegular',
    fontSize: 11.5,
    lineHeight: 16.5,
    color: '#465146',
  },

  /* CARE FOR YOU, INSIDE AND OUT */
  lifestyleSection: {
    marginTop: 20,
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },

  lifestylePhotoWrap: {
    width: '45%',
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#E5EAD7',
  },

  lifestylePhoto: {
    width: '100%',
    height: 144,
  },

  lifestyleCopy: {
    flex: 1,
  },

  lifestyleHeading: {
    fontFamily: 'PlayfairSemiBold',
    fontSize: 19,
    lineHeight: 23,
    color: '#1B2A1E',
    marginBottom: 6,
  },

  lifestyleBody: {
    fontFamily: 'InterRegular',
    fontSize: 11.5,
    lineHeight: 16.5,
    color: '#465146',
  },

  /* WHY SHOP WITH AUMVEDA */
  whySection: {
    marginTop: 24,
    marginHorizontal: 16,
  },

  whyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },

  whyRule: {
    flex: 1,
    height: 1,
    backgroundColor: '#C5CEBA',
  },

  whyHeading: {
    fontFamily: 'PlayfairSemiBold',
    fontSize: 19,
    color: '#1B2A1E',
    textAlign: 'center',
  },

  whyGridTop: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },

  whyCardThird: {
    flex: 1,
    backgroundColor: '#F4F1E7',
    borderWidth: 1,
    borderColor: '#EAE4D5',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },

  whyGridBottom: {
    flexDirection: 'row',
    gap: 8,
  },

  whyCardHalf: {
    flex: 1,
    backgroundColor: '#F4F1E7',
    borderWidth: 1,
    borderColor: '#EAE4D5',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  whyIconPill: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E5EED7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },

  whyCardTitle: {
    fontFamily: 'InterSemiBold',
    fontSize: 11.5,
    lineHeight: 15,
    color: '#1B2A1E',
    textAlign: 'center',
  },

  /* OUR PROMISE BANNER */
  promiseBanner: {
    marginTop: 22,
    marginHorizontal: 16,
    minHeight: 146,
    borderRadius: 16,
    backgroundColor: '#2A4D27',
    overflow: 'hidden',
    justifyContent: 'center',
  },

  promisePhoto: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '54%',
    height: '100%',
  },

  promiseContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    paddingRight: 16,
    paddingLeft: '43%',
    zIndex: 2,
  },

  promiseDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255, 255, 255, 0.32)',
    marginRight: 14,
  },

  promiseTextWrap: {
    flex: 1,
  },

  promiseTitle: {
    fontFamily: 'PlayfairSemiBold',
    fontSize: 19,
    color: '#FFFFFF',
    marginBottom: 5,
  },

  promiseBody: {
    fontFamily: 'InterRegular',
    fontSize: 11.2,
    lineHeight: 16,
    color: '#EAF0E7',
  },
});
