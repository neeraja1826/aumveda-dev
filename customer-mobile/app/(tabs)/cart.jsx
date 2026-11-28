import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Alert,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useCart } from '../../src/context/CartContext';
import { useWishlist } from '../../src/context/WishlistContext';
import { getProductDescriptionBySlug } from '../../src/services/productService';
import { getAddresses } from '../../src/services/addressService';
import { useAuth } from '../../src/context/AuthContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { clearStoredCoupon } from '../../src/services/couponStorage';

const LOCATION_STORAGE_KEY = '@aumveda_selected_location';

export default function CartScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [productDescriptions, setProductDescriptions] = useState({});
  const [deliveryAddress, setDeliveryAddress] = useState(null);
  const [addressLoading, setAddressLoading] = useState(true);
  const [addressError, setAddressError] = useState('');
  const [selectedItemKeys, setSelectedItemKeys] = useState([]);
  const [bulkAction, setBulkAction] = useState(false);
  const requestedDescriptions = useRef(new Set());
  const isMounted = useRef(true);
  const selectionInitialized = useRef(false);
  const previousItemKeys = useRef([]);

  // -----------------------------------------
  // CART
  // -----------------------------------------

  const {
    cartItems,
    isEmpty,
    isCartLoaded,
    cartError,
    reloadCart,
    increaseQuantity,
    decreaseQuantity,
    removeFromCart,
  } = useCart();

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await reloadCart({ preserveItems: true });
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!isCartLoaded || !isEmpty) return;
    clearStoredCoupon()
      .catch((error) => {
        console.error('Unable to clear the applied coupon:', error);
      });
  }, [isCartLoaded, isEmpty]);

  // -----------------------------------------
  // WISHLIST
  // -----------------------------------------

  const {
    addProduct,
  } = useWishlist();

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const loadDeliveryAddress = async () => {
        if (!token) {
          setDeliveryAddress(null);
          setAddressError('');
          setAddressLoading(false);
          return;
        }

        setAddressLoading(true);
        setAddressError('');

        try {
          const [response, storedLocation] = await Promise.all([
            getAddresses(token),
            AsyncStorage.getItem(LOCATION_STORAGE_KEY),
          ]);
          const addresses = Array.isArray(response)
            ? response
            : response?.addresses ??
              response?.data?.addresses ??
              response?.data ??
              [];
          const selectedLocationAddress = storedLocation
            ? addresses.find((address) =>
                [address.city, address.state]
                  .filter(Boolean)
                  .join(', ') === storedLocation
              )
            : null;
          const address =
            selectedLocationAddress ||
            addresses.find((item) => item?.is_default === true) ||
            addresses[0] ||
            null;

          if (active) setDeliveryAddress(address);
        } catch (error) {
          console.error('Unable to load the delivery address:', error);
          if (active) {
            setDeliveryAddress(null);
            setAddressError(
              error?.message || 'Unable to load the delivery address.'
            );
          }
        } finally {
          if (active) setAddressLoading(false);
        }
      };

      void loadDeliveryAddress();

      return () => {
        active = false;
      };
    }, [token])
  );

  useEffect(() => {
    if (!isCartLoaded) return;

    const currentKeys = cartItems.map((item) => String(item.itemKey));

    setSelectedItemKeys((currentKeysState) => {
      if (!selectionInitialized.current) {
        selectionInitialized.current = true;
        return currentKeys;
      }

      const currentKeySet = new Set(currentKeys);
      const previousKeySet = new Set(previousItemKeys.current);
      const retainedKeys = currentKeysState.filter((key) =>
        currentKeySet.has(key)
      );
      const newlyAddedKeys = currentKeys.filter(
        (key) => !previousKeySet.has(key)
      );

      return [...retainedKeys, ...newlyAddedKeys];
    });

    previousItemKeys.current = currentKeys;
  }, [cartItems, isCartLoaded]);

  const selectedCartItems = cartItems.filter((item) =>
    selectedItemKeys.includes(String(item.itemKey))
  );
  const allItemsSelected =
    cartItems.length > 0 && selectedCartItems.length === cartItems.length;
  const selectedSubtotal = selectedCartItems.reduce(
    (total, item) =>
      total + Number(item.price || 0) * Number(item.quantity || 0),
    0
  );

  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    cartItems.forEach((item) => {
      if (
        item.description ||
        !item.slug ||
        requestedDescriptions.current.has(item.itemKey)
      ) {
        return;
      }

      requestedDescriptions.current.add(item.itemKey);

      getProductDescriptionBySlug(item.slug)
        .then((description) => {
          if (
            isMounted.current &&
            typeof description === 'string' &&
            description.trim()
          ) {
            setProductDescriptions((current) => ({
              ...current,
              [item.itemKey]: description.trim(),
            }));
          }
        })
        .catch((error) => {
          if (error?.status !== 404) {
            console.error(
              'Cart product description lookup failed:',
              error
            );
          }
        });
    });
  }, [cartItems]);

  // -----------------------------------------
  // CART ACTIONS
  // -----------------------------------------

  const toggleItemSelection = (itemKey) => {
    const key = String(itemKey);
    setSelectedItemKeys((current) =>
      current.includes(key)
        ? current.filter((selectedKey) => selectedKey !== key)
        : [...current, key]
    );
  };

  const handleRemoveSelected = () => {
    if (selectedCartItems.length === 0 || bulkAction) return;

    Alert.alert(
      'Remove selected items',
      `Remove ${selectedCartItems.length} selected ${
        selectedCartItems.length === 1 ? 'item' : 'items'
      } from your cart?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setBulkAction(true);
            try {
              const results = await Promise.all(
                selectedCartItems.map((item) =>
                  removeFromCart(item.itemKey)
                )
              );
              if (results.some((result) => !result)) {
                Alert.alert(
                  'Some items were not removed',
                  'Please try again for the remaining items.'
                );
              }
            } finally {
              setBulkAction(false);
            }
          },
        },
      ]
    );
  };

  const handleMoveSelectedToWishlist = async () => {
    if (selectedCartItems.length === 0 || bulkAction) return;

    setBulkAction(true);
    let movedCount = 0;
    let failedCount = 0;

    try {
      for (const item of selectedCartItems) {
        const product = {
          id: item.productId,
          name: item.name,
          slug: item.slug,
          image: item.image,
          price: item.price,
          variant: item.variantId
            ? {
                id: item.variantId,
                name: item.variantName,
                price: item.price,
              }
            : null,
        };
        const result = await addProduct(product);

        if (!result?.success) {
          failedCount += 1;
          continue;
        }

        const removed = await removeFromCart(item.itemKey);
        if (removed) movedCount += 1;
        else failedCount += 1;
      }

      if (failedCount > 0) {
        Alert.alert(
          'Some items could not be moved',
          `${movedCount} ${
            movedCount === 1 ? 'item was' : 'items were'
          } moved. Please try again for the rest.`
        );
      } else {
        Alert.alert(
          'Moved to Wishlist',
          `${movedCount} ${
            movedCount === 1 ? 'item was' : 'items were'
          } moved to your wishlist.`
        );
      }
    } finally {
      setBulkAction(false);
    }
  };

  const handleCheckout = () => {
    if (selectedCartItems.length === 0) return;

    router.push({
      pathname: '/checkout',
      params: {
        selectedCartItemKeys: JSON.stringify(
          selectedCartItems.map((item) => String(item.itemKey))
        ),
      },
    });
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  const handleOpenAddress = () => {
    if (!token) {
      router.push({
        pathname: '/(auth)/login',
        params: { returnTo: '/(tabs)/cart' },
      });
      return;
    }

    router.push('/address');
  };

  const handleProductPress = (item) => {
    if (!item?.slug) {
      console.warn(
        'Cart product does not have a slug:',
        item
      );
      return;
    }

    router.push({
      pathname: '/products/[slug]',
      params: {
        slug: item.slug,
      },
    });
  };

  // -----------------------------------------
  // EMPTY CART
  // -----------------------------------------
  if (!isCartLoaded) {
    return (
      <SafeAreaView
        style={styles.emptyContainer}
        edges={['top', 'bottom']}
      >
        <ActivityIndicator
          size="large"
          color="#0F442C"
        />
      </SafeAreaView>
    );
  }

  if (cartError && isEmpty) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.emptyContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#0F442C"
              colors={['#0F442C']}
            />
          }
        >
          <Text
            style={styles.emptyDescription}
            accessibilityLiveRegion="polite"
          >
            {cartError}
          </Text>
          <Pressable
            style={styles.shopButtonWrapper}
            onPress={() => reloadCart()}
            accessibilityRole="button"
            accessibilityLabel="Retry loading your cart"
          >
            <Text style={styles.shopButtonText}>Try Again</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (isEmpty) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <ScrollView
          contentContainerStyle={styles.emptyContainer}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#0F442C"
              colors={['#0F442C']}
            />
          }
        >
          <View style={styles.emptyIconWrapper}>
            <View style={styles.emptyIconInner}>
              <Ionicons name="bag-handle-outline" size={42} color="#A87E34" />
            </View>
          </View>

          <Text style={styles.emptyTitle}>Your Cart is Empty</Text>

          <Text style={styles.emptyDescription}>
            Immerse yourself in authentic Ayurvedic wellness and discover pure botanical formulations crafted for daily harmony.
          </Text>

          <Pressable
            style={({ pressed }) => [
              styles.shopButtonWrapper,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => router.push('/products')}
            accessibilityRole="button"
            accessibilityLabel="Explore Formulations"
          >
            <LinearGradient
              colors={['#F5D68E', '#DCA84E', '#B88226']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.shopButton}
            >
              <Text style={styles.shopButtonText}>Explore Formulations</Text>
              <Ionicons name="arrow-forward" size={16} color="#082618" />
            </LinearGradient>
          </Pressable>

          <View style={styles.emptyTrustRow}>
            <View style={styles.emptyTrustItem}>
              <Ionicons name="sparkles" size={13} color="#A87E34" />
              <Text style={styles.emptyTrustText}>100% Authentic</Text>
            </View>
            <View style={styles.emptyTrustDivider} />
            <View style={styles.emptyTrustItem}>
              <Ionicons name="shield-checkmark" size={13} color="#A87E34" />
              <Text style={styles.emptyTrustText}>Secure Checkout</Text>
            </View>
            <View style={styles.emptyTrustDivider} />
            <View style={styles.emptyTrustItem}>
              <Ionicons name="gift-outline" size={13} color="#A87E34" />
              <Text style={styles.emptyTrustText}>Free Delivery</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // -----------------------------------------
  // MAIN CART
  // -----------------------------------------
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.pageHeader}>
        <Pressable
          onPress={handleBack}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color="#25382C" />
        </Pressable>
        <Text style={styles.pageTitle}>
          My Cart ({cartItems.length} {cartItems.length === 1 ? 'item' : 'items'})
        </Text>
        <Pressable
          onPress={() => router.push('/wishlist')}
          style={({ pressed }) => [
            styles.wishlistButton,
            pressed && styles.buttonPressed,
          ]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Open wishlist"
        >
          <Ionicons name="heart-outline" size={21} color="#214A34" />
        </Pressable>
      </View>

      <View style={styles.deliveryBanner}>
        <Ionicons name="location-outline" size={20} color="#214A34" />
        <View style={styles.deliveryAddressCopy}>
          <Text style={styles.deliveryBannerText}>
            {addressLoading
              ? 'Finding your delivery address...'
              : addressError
                ? 'Unable to load delivery address'
                : deliveryAddress
                ? `Deliver to ${[
                    deliveryAddress.postal_code,
                    deliveryAddress.city,
                  ]
                    .filter(Boolean)
                    .join(', ')}`
                  : token
                    ? 'Add a delivery address'
                    : 'Sign in to choose a delivery address'}
          </Text>
          {deliveryAddress ? (
            <Text style={styles.deliveryAddressDetail} numberOfLines={1}>
              {[
                deliveryAddress.recipient_name,
                deliveryAddress.address_line1,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          ) : addressError ? (
            <Text style={styles.deliveryAddressDetail} numberOfLines={1}>
              {addressError}
            </Text>
          ) : null}
        </View>
        <Pressable
          onPress={handleOpenAddress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Change delivery address"
        >
          <Ionicons name="chevron-forward" size={19} color="#65756A" />
        </Pressable>
      </View>

      {cartError ? (
        <View
          style={{
            marginHorizontal: 16,
            marginTop: 10,
            padding: 12,
            borderRadius: 12,
            backgroundColor: '#FDECEC',
          }}
        >
          <Text
            style={{ color: '#842029' }}
            accessibilityLiveRegion="polite"
          >
            {cartError}
          </Text>
          <Pressable
            onPress={() => reloadCart()}
            accessibilityRole="button"
          >
            <Text style={{ color: '#0F442C', marginTop: 6, fontWeight: '700' }}>
              Retry
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* ---------------------------------- */}
      {/* CART ITEMS */}
      {/* ---------------------------------- */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#0F442C"
            colors={['#0F442C']}
          />
        }
      >
        {cartItems.length > 0 ? (
          <View style={styles.bulkActions}>
            <Pressable
              style={({ pressed }) => [
                styles.bulkActionButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={() =>
                setSelectedItemKeys(
                  allItemsSelected
                    ? []
                    : cartItems.map((item) => String(item.itemKey))
                )
              }
              disabled={bulkAction}
              accessibilityRole="button"
              accessibilityLabel={
                allItemsSelected ? 'Deselect all items' : 'Select all items'
              }
            >
              <Ionicons
                name={allItemsSelected ? 'checkbox' : 'square-outline'}
                size={17}
                color="#214A34"
              />
              <Text style={styles.bulkActionText}>Select all</Text>
            </Pressable>
            <View style={styles.bulkActionDivider} />
            <Pressable
              style={({ pressed }) => [
                styles.bulkActionButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => void handleMoveSelectedToWishlist()}
              disabled={selectedCartItems.length === 0 || bulkAction}
              accessibilityRole="button"
            >
              <Ionicons name="heart-outline" size={16} color="#214A34" />
              <Text style={styles.bulkActionText}>Move to Wishlist</Text>
            </Pressable>
            <View style={styles.bulkActionDivider} />
            <Pressable
              style={({ pressed }) => [
                styles.bulkActionButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={handleRemoveSelected}
              disabled={selectedCartItems.length === 0 || bulkAction}
              accessibilityRole="button"
            >
              <Ionicons name="trash-outline" size={15} color="#875247" />
              <Text style={styles.removeSelectedText}>Remove</Text>
            </Pressable>
          </View>
        ) : null}

        {cartItems.map((item) => (
          <View key={item.itemKey} style={styles.cartItem}>
            <Pressable
              style={styles.selectionButton}
              onPress={() => toggleItemSelection(item.itemKey)}
              accessibilityRole="checkbox"
              accessibilityState={{
                checked: selectedItemKeys.includes(String(item.itemKey)),
              }}
              accessibilityLabel={`Select ${item.name}`}
            >
              <Ionicons
                name={
                  selectedItemKeys.includes(String(item.itemKey))
                    ? 'checkbox'
                    : 'square-outline'
                }
                size={21}
                color={
                  selectedItemKeys.includes(String(item.itemKey))
                    ? '#214A34'
                    : '#A8ACA7'
                }
              />
            </Pressable>
            {/* Image */}
            <Pressable
              style={styles.imageContainer}
              onPress={() => handleProductPress(item)}
            >
              {item.image ? (
                <Image
                  source={{ uri: item.image }}
                  style={styles.productImage}
                  resizeMode="contain"
                />
              ) : (
                <View style={styles.noImage}>
                  <Ionicons name="leaf-outline" size={28} color="#0F442C" />
                </View>
              )}
            </Pressable>

            {/* Details */}
            <View style={styles.details}>
              <View style={styles.topRow}>
                <Pressable
                  style={styles.productLink}
                  onPress={() => handleProductPress(item)}
                >
                  <Text style={styles.productName} numberOfLines={2}>
                    {item.name}
                  </Text>
                </Pressable>

                <Text style={styles.unitPrice}>
                  ₹{Number(item.price || 0).toLocaleString('en-IN')}
                </Text>
              </View>

              {(item.description || productDescriptions[item.itemKey]) ? (
                <Text style={styles.description} numberOfLines={1}>
                  {item.description || productDescriptions[item.itemKey]}
                </Text>
              ) : null}

              {/* Variant Badge */}
              {item.variantName ? (
                <View style={styles.variantBadge}>
                  <Text style={styles.variantText}>{item.variantName}</Text>
                </View>
              ) : null}

              {/* Price & Quantity Controls */}
              <View style={styles.bottomRow}>
                <View style={styles.quantityContainer}>
                  <Pressable
                    style={styles.quantityButton}
                    onPress={() => decreaseQuantity(item.itemKey)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Decrease quantity"
                  >
                    <Ionicons name="remove" size={14} color="#0F442C" />
                  </Pressable>

                  <Text style={styles.quantity}>{item.quantity}</Text>

                  <Pressable
                    style={styles.quantityButton}
                    onPress={() => increaseQuantity(item.itemKey)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Increase quantity"
                  >
                    <Ionicons name="add" size={14} color="#0F442C" />
                  </Pressable>
                </View>

                {/* Item Total */}
                <Text style={styles.itemTotal}>
                  ₹{(Number(item.price || 0) * Number(item.quantity || 0)).toLocaleString('en-IN')}
                </Text>
              </View>
            </View>
          </View>
        ))}

        {/* -------------------------------- */}
        {/* CART TOTALS AND CHECKOUT */}
        {/* -------------------------------- */}
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>Price Details</Text>
          <View style={styles.summaryDetails}>
            <View style={styles.summaryDetailRow}>
              <Text style={styles.summaryLabel}>Items selected</Text>
              <Text style={styles.summaryValue}>
                {selectedCartItems.length}
              </Text>
            </View>

            <View style={styles.summaryDetailRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryValue}>
                ₹{selectedSubtotal.toLocaleString('en-IN')}
              </Text>
            </View>

            <View style={styles.summaryDetailRow}>
              <Text style={styles.summaryLabel}>Delivery</Text>
              <Text style={styles.freeDeliveryText}>FREE</Text>
            </View>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryTotalRow}>
            <Text style={styles.totalLabel}>Total amount</Text>
            <Text style={styles.summaryPrice}>
              ₹{selectedSubtotal.toLocaleString('en-IN')}
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.checkoutButton,
              selectedCartItems.length === 0 && styles.checkoutButtonDisabled,
              pressed &&
                selectedCartItems.length > 0 &&
                styles.buttonPressed,
            ]}
            onPress={handleCheckout}
            disabled={selectedCartItems.length === 0}
            accessibilityRole="button"
            accessibilityLabel="Proceed to checkout with selected items"
          >
            <Text style={styles.checkoutText}>Proceed to Checkout</Text>
            <Ionicons name="arrow-forward" size={18} color="#25382C" />
          </Pressable>

          <View style={styles.trustRow}>
            <View style={styles.trustBadge}>
              <Ionicons name="shield-checkmark" size={16} color="#42654E" />
              <Text style={styles.trustText}>Secure Checkout</Text>
            </View>

            <View style={styles.trustBadge}>
              <Ionicons name="leaf" size={16} color="#42654E" />
              <Text style={styles.trustText}>Authentic</Text>
            </View>

            <View style={styles.trustBadge}>
              <Ionicons name="refresh" size={16} color="#42654E" />
              <Text style={styles.trustText}>Easy Returns</Text>
            </View>
          </View>
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F6F0',
  },

  buttonPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },

  pageHeader: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  pageTitle: {
    flex: 1,
    fontSize: 20,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#25382C',
  },

  wishlistButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  deliveryBanner: {
    minHeight: 58,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  deliveryAddressCopy: {
    flex: 1,
  },

  deliveryBannerText: {
    fontSize: 13,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#2D3C31',
  },

  deliveryAddressDetail: {
    marginTop: 3,
    fontSize: 11,
    fontFamily: 'InterRegular',
    color: '#778078',
  },

  bulkActions: {
    minHeight: 43,
    marginBottom: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },

  bulkActionButton: {
    flex: 1,
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },

  bulkActionDivider: {
    width: 1,
    height: 20,
    backgroundColor: '#E8E8E3',
  },

  bulkActionText: {
    fontSize: 11,
    fontFamily: 'InterMedium',
    fontWeight: '600',
    color: '#34483A',
  },

  removeSelectedText: {
    fontSize: 11,
    fontFamily: 'InterMedium',
    fontWeight: '600',
    color: '#875247',
  },

  // --------------------------------
  // SCROLL
  // --------------------------------
  scroll: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },

  // --------------------------------
  // CART ITEM
  // --------------------------------
  cartItem: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    alignItems: 'center',
  },

  selectionButton: {
    width: 28,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },

  imageContainer: {
    width: 78,
    height: 88,
    borderRadius: 8,
    backgroundColor: '#F7F5EF',
    borderWidth: 1,
    borderColor: '#EFECE4',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },

  productImage: {
    width: '90%',
    height: '90%',
  },

  noImage: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  details: {
    flex: 1,
    marginLeft: 10,
    justifyContent: 'space-between',
    minHeight: 88,
  },

  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },

  productLink: {
    flex: 1,
    paddingRight: 6,
  },

  productName: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#152E22',
  },

  removeButton: {
    padding: 3,
  },

  unitPrice: {
    fontSize: 11,
    fontFamily: 'InterMedium',
    color: '#7A817B',
  },

  description: {
    marginTop: 2,
    fontSize: 11,
    fontFamily: 'InterRegular',
    color: '#768278',
  },

  variantBadge: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    backgroundColor: '#F5F2EB',
    borderWidth: 1,
    borderColor: '#E6E0D4',
  },

  variantText: {
    fontSize: 10,
    fontFamily: 'InterMedium',
    fontWeight: '600',
    color: '#756345',
  },

  bottomRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  quantityContainer: {
    height: 29,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E5DFD2',
    backgroundColor: '#F4F0E8',
    flexDirection: 'row',
    alignItems: 'center',
  },

  quantityButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },

  quantity: {
    minWidth: 26,
    textAlign: 'center',
    fontSize: 13,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#112B1F',
  },

  itemTotal: {
    fontSize: 14,
    fontFamily: 'InterSemiBold',
    fontWeight: '800',
    color: '#0F3F2A',
  },

  bottomSpace: {
    height: 24,
  },

  // --------------------------------
  // SUMMARY
  // --------------------------------
  summary: {
    marginTop: 4,
    paddingHorizontal: 15,
    paddingTop: 16,
    paddingBottom: 14,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },

  summaryTitle: {
    fontSize: 15,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#283A2E',
  },

  summaryDetails: {
    marginTop: 13,
    gap: 10,
  },

  summaryDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  summaryLabel: {
    fontSize: 12,
    fontFamily: 'InterRegular',
    color: '#737A74',
  },

  summaryValue: {
    fontSize: 12,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#3D473F',
  },

  freeDeliveryText: {
    fontSize: 11,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#4C7757',
  },

  summaryDivider: {
    height: 1,
    marginTop: 12,
    backgroundColor: '#E8E9E5',
  },

  summaryTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },

  totalLabel: {
    fontSize: 14,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#26392C',
  },

  summaryPrice: {
    fontSize: 18,
    fontFamily: 'InterSemiBold',
    fontWeight: '800',
    color: '#26392C',
  },

  checkoutButton: {
    height: 48,
    marginTop: 15,
    borderRadius: 8,
    backgroundColor: '#E4C45F',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },

  checkoutButtonDisabled: {
    opacity: 0.5,
  },

  checkoutText: {
    fontSize: 13,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#25382C',
  },

  trustRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 13,
  },

  trustBadge: {
    flex: 1,
    minHeight: 40,
    paddingVertical: 6,
    paddingHorizontal: 4,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRadius: 7,
    backgroundColor: '#F7F7F3',
  },

  trustText: {
    fontSize: 9,
    fontFamily: 'InterRegular',
    color: '#68736B',
  },

  // --------------------------------
  // EMPTY CART
  // --------------------------------
  emptyContainer: {
    flex: 1,
    backgroundColor: '#F8F6F0',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },

  emptyIconWrapper: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1.8,
    borderColor: '#D4AF37',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    shadowColor: '#172C1E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },

  emptyIconInner: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#FAF7F2',
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyTitle: {
    fontSize: 25,
    fontFamily: 'PlayfairSemiBold',
    fontWeight: '700',
    color: '#112D20',
    letterSpacing: 0.2,
  },

  emptyDescription: {
    marginTop: 10,
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: 'InterRegular',
    color: '#69776E',
    textAlign: 'center',
  },

  shopButtonWrapper: {
    marginTop: 26,
    borderRadius: 25,
    elevation: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },

  shopButton: {
    height: 50,
    paddingHorizontal: 26,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  shopButtonText: {
    color: '#082618',
    fontSize: 14,
    fontFamily: 'InterSemiBold',
    fontWeight: '800',
    letterSpacing: 0.2,
  },

  emptyTrustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 36,
    gap: 12,
  },

  emptyTrustItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  emptyTrustText: {
    fontSize: 11,
    fontFamily: 'InterMedium',
    fontWeight: '600',
    color: '#6B7A70',
  },

  emptyTrustDivider: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#C5BEB0',
  },
});