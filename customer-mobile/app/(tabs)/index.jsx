import React, {
  useCallback,
  useEffect,
  useState,
  useMemo,
} from 'react';

import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import ProductCard from '../../src/components/home/ProductCard';
import RecentlyViewed from '../../src/components/home/RecentlyViewed';
import { getProducts } from '../../src/services/productService';
import FAQChatbot from '../../src/components/chatbot/FAQChatbot';
import {
  PlayfairDisplay_400Regular,
  PlayfairDisplay_500Medium,
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_500Medium_Italic,
} from '@expo-google-fonts/playfair-display';

import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';

import {
  getCachedHomeData,
  getHomeData,
} from '../../src/services/homeService';
import { getBuyAgainProducts } from '../../src/services/orderService';

import LoadingScreen from '../../src/components/common/LoadingScreen';
import HomeHeader, {
  getCategoryPastelTheme,
} from '../../src/components/home/HomeHeader';
import DealsOfTheWeek from '../../src/components/home/DealsOfTheWeek';
import ExploreAyurveda from '../../src/components/home/ExploreAyurveda';
import FeaturedProducts from '../../src/components/home/FeaturedProducts';
import BestsellersRail from '../../src/components/home/BestsellersRail';
import CouponsOffers from '../../src/components/home/CouponsOffers';
import CategoryCampaigns from '../../src/components/home/CategoryCampaigns';
import { colors } from '../../src/theme/colors';
import { useAuth } from '../../src/context/AuthContext';
import JustArrived from '../../src/components/home/JustArrived';

const PRODUCTS_PAGE_SIZE = 100;

const APP_HOME_SECTION_COMPONENTS = [
  {
    key: 'deals_of_week',
    aliases: ['deals_of_week', 'deals', 'hero_banner'],
    defaultOrder: 1,
  },
  {
    key: 'explore_ayurveda',
    aliases: ['explore_ayurveda', 'explore_categories', 'categories'],
    defaultOrder: 2,
  },
  {
    key: 'bestsellers',
    aliases: ['bestsellers', 'best_sellers', 'featured_products'],
    defaultOrder: 3,
  },
  {
    key: 'recently_viewed',
    aliases: ['recently_viewed'],
    defaultOrder: 4,
  },
  {
    key: 'available_coupons',
    aliases: ['available_coupons', 'coupons', 'offers'],
    defaultOrder: 5,
  },
  {
    key: 'just_arrived',
    aliases: ['just_arrived', 'new_arrivals'],
    defaultOrder: 6,
  },
  {
    key: 'category_campaigns',
    aliases: ['category_campaigns', 'campaigns'],
    defaultOrder: 7,
  },
  {
    key: 'all_products',
    aliases: ['all_products', 'product_catalog'],
    defaultOrder: 8,
  },
];

function normalizeHomeSectionKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/-/g, '_')
    .replace(/^app_/, '');
}

export default function HomeScreen() {

  // ============================================================
  // AUTH
  // ============================================================

  const {
    token,
    isAuthenticated,
    loading: authLoading,
  } = useAuth();


  // ============================================================
  // FONTS
  // ============================================================

  const [fontsLoaded] = useFonts({
    PlayfairRegular: PlayfairDisplay_400Regular,
    PlayfairMedium: PlayfairDisplay_500Medium,
    PlayfairSemiBold: PlayfairDisplay_600SemiBold,
    PlayfairItalic: PlayfairDisplay_500Medium_Italic,

    InterRegular: Inter_400Regular,
    InterMedium: Inter_500Medium,
    InterSemiBold: Inter_600SemiBold,
  });


  // ============================================================
  // HOME DATA
  // ============================================================

  const [initialCache] = useState(() => getCachedHomeData());

  const [data, setData] = useState(
    () =>
      initialCache || {
        hero: null,
        categories: [],
        featuredProducts: [],
        bundles: [],
        decorations: [],

        // App promotional banners
        banners: [],

        // Category promotional banners
        categoryBanners: [],

        // Other home sections
        coupons: [],
        newArrivals: [],
        categoryCampaigns: [],
        homeSections: [],
      }
  );


  // ============================================================
  // BUY AGAIN
  // ============================================================

  const [buyAgainProducts, setBuyAgainProducts] = useState([]);
  const [buyAgainLoading, setBuyAgainLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);


  // ============================================================
  // CATEGORY FILTERING
  // ============================================================

  const [selectedCategory, setSelectedCategory] = useState('all');

  const [selectedCategoryName, setSelectedCategoryName] =
    useState('All');

  const [categoryProducts, setCategoryProducts] = useState([]);

  const [loadingCategoryProducts, setLoadingCategoryProducts] =
    useState(false);

  const [allProducts, setAllProducts] = useState([]);
  const [loadingAllProducts, setLoadingAllProducts] = useState(false);
  const [allProductsError, setAllProductsError] = useState(null);


  // ============================================================
  // HEADER THEME
  // ============================================================

  const activeHeaderTheme = useMemo(() => {
    return getCategoryPastelTheme(selectedCategoryName, 0);
  }, [selectedCategoryName]);


  // ============================================================
  // SELECTED CATEGORY BANNER
  // ============================================================
  // Category banners now come from the API.
  // They are matched using category_id.
  // ============================================================

  const selectedCategoryBanner = useMemo(() => {
    if (selectedCategory === 'all') {
      return null;
    }

    const banners = Array.isArray(data.categoryBanners)
      ? data.categoryBanners
      : [];

    return (
      banners.find(
        (banner) =>
          String(banner?.category_id) === String(selectedCategory)
      ) || null
    );
  }, [data.categoryBanners, selectedCategory]);


  // ============================================================
  // CATEGORY SELECTION
  // ============================================================

  const handleSelectCategory = (category) => {
    const categoryId = category?.id
      ? String(category.id)
      : 'all';

    setSelectedCategory(categoryId);

    setSelectedCategoryName(category?.name || 'All');

    if (categoryId === 'all') {
      setCategoryProducts([]);
      setLoadingCategoryProducts(false);
    } else {
      setLoadingCategoryProducts(true);
    }
  };


  // ============================================================
  // FETCH PRODUCTS FOR SELECTED CATEGORY
  // ============================================================

  useEffect(() => {
    if (selectedCategory === 'all') {
      return;
    }

    let isMounted = true;

    const fetchCategoryProducts = async () => {
      try {
        setLoadingCategoryProducts(true);

        const items = await getProducts({
          categoryId: selectedCategory,
          limit: 100,
        });

        if (!isMounted) return;

        setCategoryProducts(
          Array.isArray(items) ? items : []
        );

      } catch (error) {
        console.error(
          'Error fetching category products:',
          error
        );

        if (isMounted) {
          setCategoryProducts([]);
        }

      } finally {
        if (isMounted) {
          setLoadingCategoryProducts(false);
        }
      }
    };

    fetchCategoryProducts();

    return () => {
      isMounted = false;
    };

  }, [selectedCategory]);


  // ============================================================
  // LOADING
  // ============================================================

  const [loading, setLoading] = useState(() => !initialCache);


  // ============================================================
  // ERROR
  // ============================================================

  const [error, setError] = useState(null);


  // ============================================================
  // LOAD HOME DATA
  // ============================================================

  const loadHome = useCallback(async (forceRefresh = false) => {
    try {
      setError(null);

      const response = await getHomeData({
        token,
        forceRefresh,
      });
      setData(response);

    } catch (error) {
      console.error('Home API Error:', error);

      setError(
        error?.message || 'Unable to load home.'
      );

    } finally {
      setLoading(false);
    }

  }, [token]);


  // ============================================================
  // LOAD BUY AGAIN PRODUCTS
  // ============================================================

  const loadBuyAgain = useCallback(async (silent = false) => {
    if (!token) {
      setBuyAgainProducts([]);
      if (!silent) setBuyAgainLoading(false);
      return;
    }

    try {
      if (!silent) setBuyAgainLoading(true);

      const products = await getBuyAgainProducts(token);

      setBuyAgainProducts(
        Array.isArray(products) ? products : []
      );

    } catch (error) {
      console.error('Buy Again API Error:', error);
      setBuyAgainProducts([]);
    } finally {
      if (!silent) setBuyAgainLoading(false);
    }
  }, [token]);


  // ============================================================
  // LOAD ALL PRODUCTS
  // ============================================================

  const loadAllProducts = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoadingAllProducts(true);
      setAllProductsError(null);

      const products = [];
      let offset = 0;
      let page;

      do {
        page = await getProducts({
          limit: PRODUCTS_PAGE_SIZE,
          offset,
        });

        products.push(...page);
        offset += page.length;

      } while (page.length === PRODUCTS_PAGE_SIZE);

      setAllProducts(products);

    } catch (error) {
      console.error('All Products API Error:', error);

      if (!silent) setAllProducts([]);
      setAllProductsError(
        error?.message || 'Unable to load products.'
      );

    } finally {
      if (!silent) setLoadingAllProducts(false);
    }

  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadHome(true),
        loadBuyAgain(true),
        loadAllProducts(true),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [loadAllProducts, loadBuyAgain, loadHome]);


  // ============================================================
  // REFRESH HOME WHEN SCREEN GETS FOCUS
  // ============================================================

  useFocusEffect(
    useCallback(() => {
      loadHome();
      loadBuyAgain();
      loadAllProducts();
    }, [loadHome, loadBuyAgain, loadAllProducts])
  );


  // ============================================================
  // FONT LOADING
  // ============================================================

  if (!fontsLoaded) {
    return (
      <SafeAreaView
        style={[
          styles.safeArea,
          {
            backgroundColor:
              activeHeaderTheme.statusBarColor,
          },
        ]}
        edges={['top', 'bottom']}
      >
        <LoadingScreen />
        <FAQChatbot />
      </SafeAreaView>
    );
  }


  // ============================================================
  // INITIAL LOADING
  // ============================================================

  if (loading) {
    return (
      <SafeAreaView
        style={[
          styles.safeArea,
          {
            backgroundColor:
              activeHeaderTheme.statusBarColor,
          },
        ]}
        edges={['top', 'bottom']}
      >
        <LoadingScreen />
        <FAQChatbot />
      </SafeAreaView>
    );
  }

  const allProductsSection = (
    <View style={styles.allProductsSection}>
      <View style={styles.allProductsDivider}>
        <Text style={styles.allProductsHeading}>{' '}</Text>
      </View>

      {loadingAllProducts ? (
        <ActivityIndicator
          style={styles.allProductsLoading}
          color={activeHeaderTheme.accent}
        />
      ) : allProductsError ? (
        <Text style={styles.allProductsError}>
          {allProductsError}
        </Text>
      ) : allProducts.length > 0 ? (
        <View style={styles.allProductsGrid}>
          {allProducts.map((product) => (
            <ProductCard
              key={product.id || product.slug}
              product={product}
              onPress={() => {
                if (product?.slug) {
                  router.push(`/products/${product.slug}`);
                }
              }}
            />
          ))}
        </View>
      ) : (
        <Text style={styles.allProductsEmpty}>
          No products available.
        </Text>
      )}
    </View>
  );

  const appHomeSectionElements = [
    {
      key: 'deals_of_week',
      content: <DealsOfTheWeek />,
    },
    {
      key: 'explore_ayurveda',
      content: <ExploreAyurveda categories={data.categories} />,
    },
    {
      key: 'bestsellers',
      content: <BestsellersRail products={data.featuredProducts} />,
    },
    {
      key: 'recently_viewed',
      content:
        !authLoading && isAuthenticated ? (
          <RecentlyViewed products={data.featuredProducts || []} />
        ) : null,
    },
    {
      key: 'available_coupons',
      content: <CouponsOffers coupons={data.coupons || []} />,
    },
    {
      key: 'just_arrived',
      content: <JustArrived products={data.newArrivals || []} />,
    },
    {
      key: 'category_campaigns',
      content: (
        <CategoryCampaigns
          campaigns={data.categoryCampaigns || []}
          onPressCampaign={(campaign) => {
            const category = Array.isArray(campaign.categories)
              ? campaign.categories[0]
              : campaign.categories;
            const categoryId =
              category?.id ?? campaign.category_id;

            if (!categoryId) return;

            router.navigate({
              pathname: '/(tabs)/categories',
              params: {
                categoryId: String(categoryId),
                categoryName:
                  category?.name || campaign.title || 'Products',
              },
            });
          }}
        />
      ),
    },
    {
      key: 'all_products',
      content: allProductsSection,
    },
  ]
    .filter(({ content }) => content)
    .map((entry) => {
      const configuredSection = (data.homeSections || []).find(
        (section) => {
          const sectionKey = normalizeHomeSectionKey(
            section?.key || section?.section_key
          );
          const definition = APP_HOME_SECTION_COMPONENTS.find(
            (item) => item.key === entry.key
          );
          return definition?.aliases.includes(sectionKey);
        }
      );
      const definition = APP_HOME_SECTION_COMPONENTS.find(
        (item) => item.key === entry.key
      );
      const configuredOrder = Number(configuredSection?.sort_order);

      return {
        ...entry,
        defaultOrder: definition.defaultOrder,
        sortOrder: Number.isFinite(configuredOrder)
          ? configuredOrder
          : definition.defaultOrder,
      };
    })
    .sort(
      (left, right) =>
        left.sortOrder - right.sortOrder ||
        left.defaultOrder - right.defaultOrder
    );


  // ============================================================
  // HOME UI
  // ============================================================

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        {
          backgroundColor:
            activeHeaderTheme.statusBarColor,
        },
      ]}
      edges={['top', 'bottom']}
    >
      <View style={styles.container}>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={activeHeaderTheme.accent}
              colors={[activeHeaderTheme.accent]}
            />
          }
        >

          {/* HEADER */}

          <HomeHeader
            categories={data.categories}
            selectedCategoryId={selectedCategory}
            onSelectCategory={handleSelectCategory}
          />


          {/* ERROR */}

          {error ? (
            <View style={styles.error}>
              <Text style={styles.errorText}>
                {error}
              </Text>
            </View>
          ) : null}


          {/* CATEGORY VIEW */}

          {selectedCategory !== 'all' ? (

            <View style={styles.categoryViewContainer}>

              {/* CATEGORY BANNER FROM API */}

              {selectedCategoryBanner?.image_url ||
              selectedCategoryBanner?.mobile_image_url ? (
                <View style={styles.categoryBannerWrap}>
                  <Image
                    source={{
                      uri:
                        selectedCategoryBanner.mobile_image_url ||
                        selectedCategoryBanner.image_url,
                    }}
                    style={styles.categoryBanner}
                    contentFit="cover"
                    transition={200}
                    accessibilityLabel={
                      selectedCategoryBanner.title ||
                      `${selectedCategoryName} category banner`
                    }
                  />
                </View>
              ) : null}


              {/* CATEGORY PRODUCTS */}

              {loadingCategoryProducts ? (

                <View style={styles.categoryLoadingWrap}>
                  <ActivityIndicator
                    size="large"
                    color={activeHeaderTheme.accent}
                  />

                  <Text
                    style={[
                      styles.categoryLoadingText,
                      {
                        color:
                          activeHeaderTheme.accent,
                      },
                    ]}
                  >
                    Loading {selectedCategoryName} products...
                  </Text>
                </View>

              ) : categoryProducts.length > 0 ? (

                <View style={styles.categoryGrid}>
                  {categoryProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      theme={activeHeaderTheme}
                      onPress={() => {
                        if (product?.slug) {
                          router.push(
                            `/products/${product.slug}`
                          );
                        }
                      }}
                    />
                  ))}
                </View>

              ) : (

                <View style={styles.categoryEmptyWrap}>

                  <Ionicons
                    name="leaf-outline"
                    size={42}
                    color={activeHeaderTheme.accent}
                  />

                  <Text
                    style={[
                      styles.categoryEmptyTitle,
                      {
                        color:
                          activeHeaderTheme.accent,
                      },
                    ]}
                  >
                    No products found
                  </Text>

                  <Text style={styles.categoryEmptySub}>
                    We are currently restocking Ayurvedic{' '}
                    {selectedCategoryName} essentials.
                  </Text>

                  <Pressable
                    style={[
                      styles.categoryBackHomeBtn,
                      {
                        backgroundColor:
                          activeHeaderTheme.accent,
                      },
                    ]}
                    onPress={() =>
                      handleSelectCategory({
                        id: 'all',
                        name: 'All',
                      })
                    }
                  >
                    <Text
                      style={styles.categoryBackHomeText}
                    >
                      View All Products
                    </Text>
                  </Pressable>

                </View>

              )}

            </View>

          ) : (

            /* NORMAL HOME CONTENT */

            <>
              {appHomeSectionElements.map(({ key, content }) =>
                React.cloneElement(content, { key })
              )}
            </>

          )}

        </ScrollView>

      </View>
      <FAQChatbot />
    </SafeAreaView>
  );
}


// ============================================================
// STYLES
// ============================================================

const styles = StyleSheet.create({

  safeArea: {
    flex: 1,
    backgroundColor: '#CEA04B',
  },

  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  scroll: {
    paddingBottom: 20,
  },

  error: {
    margin: 16,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#F7E5E1',
  },

  errorText: {
    textAlign: 'center',
    color: '#914D43',
    fontSize: 12,
  },

  categoryViewContainer: {
    paddingTop: 16,
    paddingBottom: 24,
  },

  categoryBannerWrap: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#FCE9E8',
  },

  categoryBanner: {
    width: '100%',
    aspectRatio: 3,
  },

  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },

  allProductsSection: {
    marginBottom: 8,
  },

  allProductsDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 18,
  },

  allProductsDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#D8D2C7',
  },

  allProductsHeading: {
    fontFamily: 'InterSemiBold',
    fontSize: 12,
    letterSpacing: 1.2,
    color: '#123D2B',
  },

  allProductsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },

  allProductsLoading: {
    marginVertical: 28,
  },

  allProductsError: {
    marginHorizontal: 16,
    marginVertical: 20,
    textAlign: 'center',
    color: '#914D43',
    fontSize: 12,
  },

  allProductsEmpty: {
    marginHorizontal: 16,
    marginVertical: 20,
    textAlign: 'center',
    color: '#716F68',
    fontSize: 12,
  },

  categoryLoadingWrap: {
    paddingVertical: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },

  categoryLoadingText: {
    marginTop: 12,
    fontFamily: 'InterMedium',
    fontSize: 13,
    color: '#716F68',
  },

  categoryEmptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },

  categoryEmptyTitle: {
    fontFamily: 'PlayfairSemiBold',
    fontSize: 18,
    color: '#123D2B',
    marginTop: 12,
    marginBottom: 4,
  },

  categoryEmptySub: {
    fontFamily: 'InterRegular',
    fontSize: 12.5,
    color: '#716F68',
    textAlign: 'center',
    marginBottom: 16,
  },

  categoryBackHomeBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: '#123D2B',
  },

  categoryBackHomeText: {
    fontFamily: 'InterSemiBold',
    fontSize: 12,
    color: '#FFFFFF',
  },

});
