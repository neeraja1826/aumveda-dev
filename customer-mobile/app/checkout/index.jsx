import React, { useEffect, useMemo, useState } from 'react';

import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCart } from '../../src/context/CartContext';
import { useAuth } from '../../src/context/AuthContext';

import {
  getAddresses,
} from '../../src/services/addressService';

import {
  createOrder,
  createBuyNowOrder,
} from '../../src/services/orderService';

import CouponApplication from '../../src/components/CouponApplication';
import {
  clearStoredCoupon,
  getStoredCoupon,
} from '../../src/services/couponStorage';

import { colors } from '../../src/theme/colors';

import {
  getProductBySlug,
} from '../../src/services/productService';

const PAYMENT_OPTIONS = [
  {
    id: 'cod',
    title: 'Cash on Delivery',
    subtitle: 'Pay when your order is delivered',
    icon: 'cash-outline',
  },
  {
    id: 'upi',
    title: 'UPI',
    subtitle: 'Pay using any UPI app',
    icon: 'phone-portrait-outline',
    comingSoon: true,
  },
  {
    id: 'card',
    title: 'Debit / Credit Card',
    subtitle: 'Visa, Mastercard, RuPay & more',
    icon: 'card-outline',
    comingSoon: true,
  },
  {
    id: 'net-banking',
    title: 'Net Banking',
    subtitle: 'Pay using your bank account',
    icon: 'business-outline',
    comingSoon: true,
  },
  {
    id: 'wallet',
    title: 'Wallets',
    subtitle: 'Paytm, PhonePe & more',
    icon: 'wallet-outline',
    comingSoon: true,
  },
];

export default function CheckoutRoute() {
  const router = useRouter();
const {
  buyNow,
  productId,
  productSlug,
  variantId,
  quantity,
  addressId,
  selectedCartItemKeys: selectedCartItemKeysParam,
} = useLocalSearchParams();
  const {
    cartItems,
    subtotal: cartSubtotal,
    isEmpty: cartIsEmpty,
    isCartLoaded,
    clearCart,
    removeFromCart,
  } = useCart();

  const isBuyNow = buyNow === 'true';
  const selectedCartItemKeysJson = Array.isArray(selectedCartItemKeysParam)
    ? selectedCartItemKeysParam[0]
    : selectedCartItemKeysParam;
  const selectedCartItemKeySet = useMemo(() => {
    if (selectedCartItemKeysJson === undefined) return null;

    try {
      const keys = JSON.parse(selectedCartItemKeysJson);
      if (!Array.isArray(keys) || keys.some((key) => key == null)) {
        return new Set();
      }
      return new Set(keys.map(String));
    } catch (error) {
      console.error('Invalid selected cart item keys:', error);
      return new Set();
    }
  }, [selectedCartItemKeysJson]);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponSheetVisible, setCouponSheetVisible] = useState(false);

  useEffect(() => {
    let active = true;

    if (isBuyNow) {
      return () => {
        active = false;
      };
    }

    getStoredCoupon()
      .then((coupon) => {
        if (active) setAppliedCoupon(coupon);
      })
      .catch((error) => {
        console.error('Unable to load the applied coupon:', error);
      });

    return () => {
      active = false;
    };
  }, [isBuyNow]);

  const initialBuyNowQuantity = Math.max(1, Number(quantity || 1));
  const [buyNowCheckoutQuantity, setBuyNowCheckoutQuantity] = useState(initialBuyNowQuantity);
  const buyNowQuantity = Math.max(1, Number(buyNowCheckoutQuantity || 1));

  useEffect(() => {
    setBuyNowCheckoutQuantity(initialBuyNowQuantity);
  }, [initialBuyNowQuantity]);

  const [buyNowProduct, setBuyNowProduct] = useState(null);
  const [buyNowLoading, setBuyNowLoading] = useState(false);

  useEffect(() => {
    if (!isBuyNow || !productSlug) {
      setBuyNowProduct(null);
      setBuyNowLoading(false);
      return;
    }

    let cancelled = false;

    const loadBuyNowProduct = async () => {
      try {
        setBuyNowLoading(true);

        console.log(
          'BUY NOW PRODUCT SLUG:',
          String(productSlug)
        );

        const data = await getProductBySlug(
          String(productSlug)
        );

        if (cancelled) return;

        console.log(
          'BUY NOW PRODUCT RESPONSE:',
          JSON.stringify(data, null, 2)
        );

        if (!data) {
          throw new Error('Product not found');
        }

        setBuyNowProduct(data);
      } catch (error) {
        if (cancelled) return;

        console.error(
          'BUY NOW PRODUCT ERROR:',
          error
        );
        setBuyNowProduct(null);
      } finally {
        if (!cancelled) {
          setBuyNowLoading(false);
        }
      }
    };

    loadBuyNowProduct();

    return () => {
      cancelled = true;
    };
  }, [isBuyNow, productSlug]);

  const buyNowItem = useMemo(() => {
    if (
      !isBuyNow ||
      !buyNowProduct ||
      !productId
    ) {
      return null;
    }

    const variant =
      buyNowProduct.variant ?? null;

    const itemPrice = Number(
      buyNowProduct.price ??
      variant?.price ??
      0
    );

    const image =
      buyNowProduct.image ??
      buyNowProduct.image_url ??
      buyNowProduct.thumbnail ??
      buyNowProduct.images?.[0] ??
      buyNowProduct.product_images?.find(
        (item) => item?.is_primary
      )?.image_url ??
      buyNowProduct.product_images?.[0]
        ?.image_url ??
      null;

    const selectedVariantId =
      variantId || variant?.id || null;

    const stock = Number(
      buyNowProduct.stock_quantity ??
      variant?.stock_quantity ??
      999999
    );

    return {
      ...buyNowProduct,
      id: buyNowProduct.id ?? productId,
      productId:
        buyNowProduct.id ?? productId,
      variantId: selectedVariantId,
      itemKey: `${productId}-${selectedVariantId || 'default'}`,
      name:
        buyNowProduct.name ??
        buyNowProduct.title ??
        'Product',
      image,
      variantName:
        buyNowProduct.variantName ??
        variant?.name ??
        '',
      price: itemPrice,
      stock_quantity: stock,
      quantity: buyNowQuantity,
    };
  }, [
    isBuyNow,
    buyNowProduct,
    productId,
    variantId,
    buyNowQuantity,
  ]);

  const checkoutItems = useMemo(
    () =>
      isBuyNow
        ? buyNowItem
          ? [buyNowItem]
          : []
        : selectedCartItemKeySet
          ? cartItems.filter((item) =>
              selectedCartItemKeySet.has(String(item.itemKey))
            )
          : cartItems,
    [isBuyNow, buyNowItem, cartItems, selectedCartItemKeySet]
  );

  const subtotal = useMemo(
    () => checkoutItems.reduce(
      (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
      0
    ),
    [checkoutItems]
  );
  const couponContextKey = useMemo(
    () => checkoutItems
      .map((item) =>
        `${item?.variantId || item?.variant_id || item?.variant?.id || item?.id}:${Number(item?.quantity || 1)}`
      )
      .sort()
      .join('|'),
    [checkoutItems]
  );

  const isEmpty = checkoutItems.length === 0;

  const {
    token,
    isAuthenticated,
  } = useAuth();

  // -----------------------------------------
  // ADDRESS STATE
  // -----------------------------------------

  const [addresses, setAddresses] =
    useState([]);

  const [selectedAddressId, setSelectedAddressId] =
    useState(null);

  const [loadingAddresses, setLoadingAddresses] =
    useState(true);

  const [addressError, setAddressError] =
    useState(null);

  // -----------------------------------------
  // ORDER STATE
  // -----------------------------------------

  const [placingOrder, setPlacingOrder] =
    useState(false);

  const [orderSuccessVisible, setOrderSuccessVisible] =
    useState(false);
  const [orderSuccessMessage, setOrderSuccessMessage] = useState(
    'Thank you for shopping with AUMVEDA. Your order has been received.'
  );

  // The backend currently supports Cash on Delivery only.
  const [paymentMethod, setPaymentMethod] =
    useState('cod');

  // -----------------------------------------
  // DELIVERY
  // -----------------------------------------

  const deliveryCharge = 0;

  const effectiveCoupon = appliedCoupon;
  const couponDiscount = effectiveCoupon?.applied
    ? Math.min(Number(subtotal || 0), Number(effectiveCoupon.discount_amount || 0))
    : 0;

  const total = useMemo(() => {
    return (
      Number(subtotal || 0) +
      Number(deliveryCharge || 0) -
      couponDiscount
    );
  }, [subtotal, deliveryCharge, couponDiscount]);

  // -----------------------------------------
  // FORMAT PRICE
  // -----------------------------------------

  const formatPrice = (value) => {
    return `₹${Number(value || 0).toLocaleString('en-IN', {
      maximumFractionDigits: 2,
    })}`;
  };

  // -----------------------------------------
  // LOAD ADDRESSES
  // -----------------------------------------

  const loadAddresses = async () => {
    try {
      setLoadingAddresses(true);
      setAddressError(null);

      const response = await getAddresses(token);
      const addressList = Array.isArray(response)
        ? response
        : response?.addresses ?? response?.data?.addresses ?? response?.data ?? [];

      setAddresses(Array.isArray(addressList) ? addressList : []);

      if (addressList.length > 0) {
        const requestedAddress = addressId
  ? addressList.find(
      (item) => String(item.id) === String(addressId)
    )
  : null;

const defaultAddress = addressList.find(
  (item) => item?.is_default === true
);

const addressToSelect = requestedAddress || defaultAddress || null;

setSelectedAddressId(addressToSelect?.id ?? null);
      } else {
        setSelectedAddressId(null);
      }
    } catch (error) {
      console.error('Load addresses error:', error);
      setAddressError(error?.message || 'Unable to load addresses.');
      setAddresses([]);
      setSelectedAddressId(null);
    } finally {
      setLoadingAddresses(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && token) {
      loadAddresses();
    } else {
      setAddresses([]);
      setSelectedAddressId(null);
      setLoadingAddresses(false);
    }
  }, [isAuthenticated, token, addressId]);

  const selectedAddress =
    addresses.find(
      (address) => String(address.id) === String(selectedAddressId)
    ) || null;

  const handleAddAddress = () => {
    router.push({
      pathname: '/address',
      params: {
        returnToCheckout: 'true',
        ...(selectedCartItemKeysJson !== undefined
          ? { selectedCartItemKeys: selectedCartItemKeysJson }
          : {}),
        ...(buyNow ? { buyNow: String(buyNow) } : {}),
        ...(productId ? { productId: String(productId) } : {}),
        ...(productSlug ? { productSlug: String(productSlug) } : {}),
        ...(variantId ? { variantId: String(variantId) } : {}),
        ...(quantity ? { quantity: String(quantity) } : {}),
      },
    });
  };

  const handleShowAllAddresses = () => {
    router.push({
      pathname: '/address',
      params: {
        returnToCheckout: 'true',
        ...(selectedCartItemKeysJson !== undefined
          ? { selectedCartItemKeys: selectedCartItemKeysJson }
          : {}),
        ...(buyNow ? { buyNow: String(buyNow) } : {}),
        ...(productId ? { productId: String(productId) } : {}),
        ...(productSlug ? { productSlug: String(productSlug) } : {}),
        ...(variantId ? { variantId: String(variantId) } : {}),
        ...(quantity ? { quantity: String(quantity) } : {}),
      },
    });
  };

  const handleEditAddress = () => {
    if (!selectedAddress?.id) return;

    router.push({
      pathname: '/address',
      params: {
        addressId: String(selectedAddress.id),
        returnToCheckout: 'true',
        ...(selectedCartItemKeysJson !== undefined
          ? { selectedCartItemKeys: selectedCartItemKeysJson }
          : {}),
        ...(buyNow ? { buyNow: String(buyNow) } : {}),
        ...(productId ? { productId: String(productId) } : {}),
        ...(productSlug ? { productSlug: String(productSlug) } : {}),
        ...(variantId ? { variantId: String(variantId) } : {}),
        ...(quantity ? { quantity: String(quantity) } : {}),
      },
    });
  };

  // -----------------------------------------
  // VALIDATE ADDRESS
  // -----------------------------------------

  const validateSelectedAddress = () => {
    if (!selectedAddress) {
      Alert.alert(
        'Add delivery address',
        'Please add a delivery address before placing your order.',
        [
          {
            text: 'Add Address',
            onPress: handleAddAddress,
          },
          {
            text: 'Cancel',
            style: 'cancel',
          },
        ]
      );

      return false;
    }

    if (
      !selectedAddress.recipient_name ||
      !selectedAddress.phone ||
      !selectedAddress.address_line1 ||
      !selectedAddress.city ||
      !selectedAddress.state ||
      !selectedAddress.postal_code
    ) {
      Alert.alert(
        'Incomplete address',
        'Please edit your address and complete all required details.'
      );

      return false;
    }

    return true;
  };

  // -----------------------------------------
  // PLACE ORDER
  // -----------------------------------------

  const handlePlaceOrder = async () => {
    if (placingOrder) {
      return;
    }

    if (isBuyNow ? checkoutItems.length === 0 : isEmpty) {
      Alert.alert(
        isBuyNow ? 'Product unavailable' : 'Cart is empty',
        isBuyNow
          ? 'The selected product could not be loaded. Please go back and try Buy Now again.'
          : 'Please add products to your cart before checkout.'
      );

      return;
    }

    if (!isAuthenticated || !token) {
      Alert.alert(
        'Login required',
        'Please login before placing your order.'
      );

      return;
    }

    if (!selectedAddress?.id) {
      Alert.alert(
        'Select delivery address',
        'Please select a delivery address before placing your order.'
      );
      return;
    }

    if (!validateSelectedAddress()) {
      return;
    }

    if (isBuyNow && checkoutItems.length !== 1) {
      Alert.alert(
        'Product unavailable',
        'The selected product could not be loaded. Please go back and try Buy Now again.'
      );
      return;
    }

    try {
      setPlacingOrder(true);

      // -----------------------------------------
      // SHIPPING ADDRESS
      // -----------------------------------------

      // -----------------------------------------
      // CREATE ORDER
      // -----------------------------------------

      const name = selectedAddress.recipient_name;
      const phone = selectedAddress.phone;
      const address = selectedAddress.address_line1;
      const pincode = selectedAddress.postal_code;
      const currentToken = token;

      if (!currentToken) {
        Alert.alert(
          'Login required',
          'Please login before placing your order.'
        );
        return;
      }
      const order = isBuyNow
        ? await createBuyNowOrder({
            addressId: selectedAddress.id,
            variantId: checkoutItems[0]?.variantId,
            quantity: Number(checkoutItems[0]?.quantity || 1),
            paymentMethod,
            couponCode: effectiveCoupon?.applied
              ? effectiveCoupon.code
              : null,
            couponPlacement: effectiveCoupon?.applied
              ? effectiveCoupon.placement
              : null,
          })
        : await createOrder({
            token: currentToken,
            addressId: selectedAddress.id,
            shippingAddress: {
              recipient_name: name.trim(),
              phone: phone.replace(/\D/g, ''),
              address_line1: address.trim(),
              city: selectedAddress.city.trim(),
              state: selectedAddress.state.trim(),
              postal_code: pincode.replace(/\D/g, ''),
              country: 'India',
            },
            paymentMethod,
            couponCode: effectiveCoupon?.applied
              ? effectiveCoupon.code
              : null,
            couponPlacement: effectiveCoupon?.applied
              ? effectiveCoupon.placement
              : null,
            items: checkoutItems.map((item) => ({
              product_id: item.productId ?? item.id,
              variant_id: item.variantId ?? item.variant?.id ?? null,
              name: item.name,
              quantity: Number(item.quantity || 1),
              price: Number(item.price || 0),
            })),
          });

      console.log(
        'ORDER CREATED:',
        JSON.stringify(
          order,
          null,
          2
        )
      );

      if (!order) {
        throw new Error(
          'Order was not created.'
        );
      }

      // -----------------------------------------
      // CLEAR CART ONLY AFTER SUCCESS
      // -----------------------------------------
      // Buy Now is a direct checkout and must not remove
      // unrelated products from the user's cart.
      if (!isBuyNow) {
        const isPartialCartOrder =
          selectedCartItemKeySet !== null &&
          checkoutItems.length < cartItems.length;
        const cleanupSucceeded = isPartialCartOrder
          ? (
              await Promise.all(
                checkoutItems.map((item) => removeFromCart(item.itemKey))
              )
            ).every(Boolean)
          : await clearCart();

        try {
          await clearStoredCoupon();
        } catch (storageError) {
          console.error('Unable to clear the applied coupon:', storageError);
        }
        setAppliedCoupon(null);
        setOrderSuccessMessage(
          cleanupSucceeded
            ? 'Thank you for shopping with AUMVEDA. Your order has been received.'
            : 'Your order was placed, but some purchased items may still be in your cart. Please review your cart before ordering again.'
        );
      }

      // -----------------------------------------
      // SUCCESS
      // -----------------------------------------

      // Use an in-app modal instead of Alert.alert(). React Native's
      // Alert.alert() does not reliably render native-style alerts on Expo Web.
      setOrderSuccessVisible(true);
    } catch (error) {
      console.error(
        'Place order error:',
        error
      );

      Alert.alert(
        'Order failed',
        error?.message ||
          'Something went wrong while placing your order. Please try again.'
      );
    } finally {
      setPlacingOrder(false);
    }
  };

  // -----------------------------------------
  // BUY NOW LOADING
  // -----------------------------------------

  if (isBuyNow && buyNowLoading) {
    return (
      <SafeAreaView
        style={styles.emptyContainer}
        edges={['top', 'bottom']}
      >
        <ActivityIndicator
          size="large"
          color={colors.primary}
        />

        <Text
          style={[
            styles.emptyTitle,
            { marginTop: 16 },
          ]}
        >
          Loading checkout...
        </Text>
      </SafeAreaView>
    );
  }

  if (!isBuyNow && !isCartLoaded) {
    return (
      <SafeAreaView
        style={styles.emptyContainer}
        edges={['top', 'bottom']}
      >
        <ActivityIndicator
          size="large"
          color={colors.primary}
        />
        <Text style={styles.emptyTitle}>
          Loading your cart...
        </Text>
      </SafeAreaView>
    );
  }

  // -----------------------------------------
  // EMPTY CART / INVALID BUY NOW
  // -----------------------------------------

  if (isBuyNow && !buyNowLoading && isEmpty) {
    return (
      <SafeAreaView
        style={styles.emptyContainer}
        edges={['top', 'bottom']}
      >
        <View style={styles.emptyIcon}>
          <Ionicons
            name="alert-circle-outline"
            size={42}
            color={colors.primary}
          />
        </View>

        <Text style={styles.emptyTitle}>
          Product unavailable
        </Text>

        <Text style={styles.emptyMessage}>
          We could not load this product. Please go back and try Buy Now again.
        </Text>

        <Pressable
          style={styles.shopButton}
          onPress={() => router.back()}
        >
          <Text style={styles.shopButtonText}>
            Go Back
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!isBuyNow && isEmpty) {
    return (
      <SafeAreaView
        style={styles.emptyContainer}
        edges={['top', 'bottom']}
      >
        <View style={styles.emptyIcon}>
          <Ionicons
            name="bag-outline"
            size={42}
            color={colors.primary}
          />
        </View>

        <Text style={styles.emptyTitle}>
          Your cart is empty
        </Text>

        <Text style={styles.emptyMessage}>
          Add some Ayurvedic products before
          proceeding to checkout.
        </Text>

        <Pressable
          style={styles.shopButton}
          onPress={() =>
            selectedCartItemKeySet ? router.back() : router.replace('/(tabs)')
          }
        >
          <Text style={styles.shopButtonText}>
            {selectedCartItemKeySet ? 'Back to Cart' : 'Continue Shopping'}
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!isAuthenticated || !token) {
    return (
      <SafeAreaView
        style={styles.emptyContainer}
        edges={['top', 'bottom']}
      >
        <View style={styles.emptyIcon}>
          <Ionicons
            name="lock-closed-outline"
            size={38}
            color={colors.primary}
          />
        </View>
        <Text style={styles.emptyTitle}>Sign in to continue</Text>
        <Text style={styles.emptyMessage}>
          Your cart is saved on this device. Sign in or create an account to add
          a delivery address and continue to payment.
        </Text>
        <Pressable
          style={styles.shopButton}
          onPress={() => router.push({
            pathname: '/(auth)/login',
            params: {
              returnTo:
                selectedCartItemKeysJson !== undefined
                  ? `/checkout?selectedCartItemKeys=${encodeURIComponent(
                      selectedCartItemKeysJson
                    )}`
                  : '/checkout',
            },
          })}
        >
          <Text style={styles.shopButtonText}>Sign in</Text>
        </Pressable>
        <Pressable
          style={styles.registerButton}
          onPress={() => router.push({
            pathname: '/(auth)/register',
            params: {
              returnTo:
                selectedCartItemKeysJson !== undefined
                  ? `/checkout?selectedCartItemKeys=${encodeURIComponent(
                      selectedCartItemKeysJson
                    )}`
                  : '/checkout',
            },
          })}
        >
          <Text style={styles.registerButtonText}>Create account</Text>
        </Pressable>
        <Pressable
          style={styles.backToCartButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backToCartText}>Back to cart</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  // -----------------------------------------
  // CHECKOUT
  // -----------------------------------------

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'bottom']}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior={
          Platform.OS === 'ios'
            ? 'padding'
            : undefined
        }
      >
      {/* HEADER */}

      <View style={styles.header}>
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons
            name="arrow-back"
            size={22}
            color={colors.text}
          />
        </Pressable>

        <View style={styles.headerHeading}>
          <Text style={styles.headerTitle}>
            Checkout
          </Text>
        </View>

        <View style={styles.secureHeaderBadge}>
          <Ionicons
            name="shield-checkmark-outline"
            size={17}
            color={colors.primary}
          />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          styles.scrollContent
        }
      >
        {/* -------------------------------- */}
        {/* DELIVERY ADDRESS */}
        {/* -------------------------------- */}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons
                name="location-outline"
                size={19}
                color={colors.primary}
              />
            </View>

            <View style={styles.sectionHeaderText}>
              <Text style={styles.sectionTitle}>
                Deliver to
              </Text>
            </View>

            {selectedAddress ? (
              <Pressable
                onPress={handleShowAllAddresses}
                style={styles.compactChangeButton}
              >
                <Text style={styles.compactChangeText}>Change</Text>
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={colors.primary}
                />
              </Pressable>
            ) : null}
          </View>

          {/* LOADING */}

          {loadingAddresses ? (
            <View style={styles.addressLoading}>
              <ActivityIndicator
                size="small"
                color={colors.primary}
              />

              <Text
                style={styles.addressLoadingText}
              >
                Loading your addresses...
              </Text>
            </View>
          ) : null}

          {/* ERROR */}

          {!loadingAddresses &&
          addressError ? (
            <View style={styles.addressErrorBox}>
              <Ionicons
                name="alert-circle-outline"
                size={22}
                color={colors.primary}
              />

              <View
                style={
                  styles.addressErrorContent
                }
              >
                <Text
                  style={
                    styles.addressErrorTitle
                  }
                >
                  Unable to load addresses
                </Text>

                <Text
                  style={
                    styles.addressErrorText
                  }
                >
                  {addressError}
                </Text>

                <Pressable
                  onPress={loadAddresses}
                  style={
                    styles.retryButton
                  }
                >
                  <Text
                    style={
                      styles.retryButtonText
                    }
                  >
                    Try Again
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* NO ADDRESS */}

          {!loadingAddresses &&
          !addressError &&
          addresses.length === 0 ? (
            <View style={styles.noAddressBox}>
              <View style={styles.noAddressIcon}>
                <Ionicons
                  name="location-outline"
                  size={30}
                  color={colors.primary}
                />
              </View>

              <Text
                style={styles.noAddressTitle}
              >
                No delivery address added
              </Text>

              <Text
                style={styles.noAddressText}
              >
                Add an address to continue with
                your order.
              </Text>

              <Pressable
                style={styles.addAddressButton}
                onPress={handleAddAddress}
              >
                <Ionicons
                  name="add"
                  size={18}
                  color={colors.white}
                />

                <Text
                  style={
                    styles.addAddressButtonText
                  }
                >
                  Add Address
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* SAVED ADDRESSES */}

          {!loadingAddresses &&
          !addressError &&
          addresses.length > 0 ? (
            <View>
              {selectedAddress ? (
                <View style={styles.addressCard}>
                  <View style={styles.compactAddressTitle}>
                    <Text style={styles.addressRecipient}>
                      {selectedAddress.recipient_name}
                    </Text>

                    {selectedAddress.label ? (
                      <View style={styles.compactAddressLabel}>
                        <Text style={styles.compactAddressLabelText}>
                          {selectedAddress.label.toUpperCase()}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text
                    style={styles.compactAddressText}
                    numberOfLines={2}
                  >
                    {[
                      selectedAddress.address_line1,
                      selectedAddress.address_line2,
                      selectedAddress.city,
                      selectedAddress.state,
                      selectedAddress.postal_code,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </Text>

                  <Text style={styles.compactAddressPhone}>
                    {selectedAddress.phone}
                  </Text>
                </View>
              ) : (
                <View style={styles.noAddressBox}>
                  <View style={styles.noAddressIcon}>
                    <Ionicons
                      name="location-outline"
                      size={30}
                      color={colors.primary}
                    />
                  </View>

                  <Text style={styles.noAddressTitle}>
                    Select a delivery address
                  </Text>

                  <Text style={styles.noAddressText}>
                    Choose an address before placing your order.
                  </Text>
                </View>
              )}
            </View>
          ) : null}
        </View>

        {/* -------------------------------- */}
        {/* ORDER ITEMS */}
        {/* -------------------------------- */}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons
                name="bag-outline"
                size={19}
                color={colors.primary}
              />
            </View>

            <View style={styles.sectionHeaderText}>
              <View style={styles.orderSummaryTitle}>
                <Text style={styles.sectionTitle}>Order Summary</Text>
                <Text style={styles.itemCount}>
                  ({checkoutItems.length}{' '}
                  {checkoutItems.length === 1 ? 'Item' : 'Items'})
                </Text>
              </View>
            </View>

            {!isBuyNow ? (
              <Pressable
                onPress={() => router.back()}
                style={styles.editItemsButton}
              >
                <Text style={styles.compactChangeText}>Edit Items</Text>
                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={colors.primary}
                />
              </Pressable>
            ) : null}
          </View>

          {checkoutItems.map((item) => (
            <View
              key={item.itemKey}
              style={styles.productRow}
            >
              <View
                style={
                  styles.productImageBox
                }
              >
                {item.image ? (
                  <Image
                    source={{
                      uri: item.image,
                    }}
                    style={
                      styles.productImage
                    }
                    resizeMode="contain"
                  />
                ) : (
                  <Ionicons
                    name="leaf-outline"
                    size={28}
                    color={
                      colors.primary
                    }
                  />
                )}
              </View>

              <View
                style={
                  styles.productInfo
                }
              >
                <Text
                  style={
                    styles.productName
                  }
                  numberOfLines={2}
                >
                  {item.name}
                </Text>

                {item.variantName ? (
                  <Text
                    style={
                      styles.variant
                    }
                  >
                    {item.variantName}
                  </Text>
                ) : null}

                <Text
                  style={
                    styles.quantity
                  }
                >
                  Qty: {item.quantity}
                </Text>

                {isBuyNow ? (
                  <View style={styles.buyNowQuantityControls}>
                    <Pressable
                      style={[
                        styles.buyNowQuantityButton,
                        item.quantity <= 1 && styles.buyNowQuantityButtonDisabled,
                      ]}
                      onPress={() => {
                        if (buyNowCheckoutQuantity > 1) {
                          setBuyNowCheckoutQuantity((current) => current - 1);
                        }
                      }}
                      disabled={buyNowCheckoutQuantity <= 1}
                    >
                      <Text style={styles.buyNowQuantityButtonText}>−</Text>
                    </Pressable>

                    <Text style={styles.buyNowQuantityValue}>
                      {buyNowCheckoutQuantity}
                    </Text>

                    <Pressable
                      style={[
                        styles.buyNowQuantityButton,
                        buyNowCheckoutQuantity >= Number(item.stock_quantity ?? item.variant?.stock_quantity ?? 999999) &&
                          styles.buyNowQuantityButtonDisabled,
                      ]}
                      onPress={() => {
                        const availableStock = Number(
                          item.stock_quantity ?? item.variant?.stock_quantity ?? 999999
                        ) || 999999;

                        if (buyNowCheckoutQuantity < availableStock) {
                          setBuyNowCheckoutQuantity((current) => current + 1);
                        }
                      }}
                    >
                      <Text style={styles.buyNowQuantityButtonText}>+</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>

              <Text
                style={
                  styles.productPrice
                }
              >
                {formatPrice(
                  Number(item.price) *
                    Number(
                      item.quantity
                    )
                )}
              </Text>
            </View>
          ))}
        </View>

        <Pressable
          style={styles.couponSection}
          onPress={() => setCouponSheetVisible(true)}
        >
          <View style={styles.sectionIcon}>
            <Ionicons
              name="ticket-outline"
              size={20}
              color={colors.primary}
            />
          </View>

          <View style={styles.couponSectionContent}>
            <Text style={styles.sectionTitle}>Apply Coupon</Text>
            {effectiveCoupon?.applied ? (
              <View style={styles.appliedCouponSummary}>
                <Ionicons
                  name="checkmark-circle"
                  size={15}
                  color="#2A8D43"
                />
                <Text style={styles.appliedCouponSummaryText}>
                  {effectiveCoupon.code} applied — saving{' '}
                  {formatPrice(couponDiscount)}
                </Text>
              </View>
            ) : (
              <Text style={styles.sectionSubtitle}>
                Save more on this order
              </Text>
            )}
          </View>

          <Ionicons
            name="chevron-forward"
            size={19}
            color={colors.primary}
          />
        </Pressable>

        {/* -------------------------------- */}
        {/* PAYMENT METHOD */}
        {/* -------------------------------- */}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons
                name="card-outline"
                size={19}
                color={colors.primary}
              />
            </View>

            <View>
              <Text style={styles.sectionTitle}>
                Payment Method
              </Text>

              <Text style={styles.sectionSubtitle}>
                Choose a payment option
              </Text>
            </View>
          </View>

          <View style={styles.paymentOptions}>
            {PAYMENT_OPTIONS.map((option, index) => {
              const isSelected = paymentMethod === option.id;
              const isLastOption = index === PAYMENT_OPTIONS.length - 1;

              return (
                <Pressable
                  key={option.id}
                  style={[
                    styles.paymentOption,
                    isLastOption && styles.paymentOptionLast,
                    isSelected && styles.paymentOptionSelected,
                    option.comingSoon && styles.paymentOptionUnavailable,
                  ]}
                  onPress={() => {
                    if (option.comingSoon) {
                      Alert.alert(
                        'Coming soon',
                        'Online payments are not available yet. Please choose Cash on Delivery.'
                      );
                      return;
                    }

                    setPaymentMethod(option.id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                >
                  <View style={styles.paymentOptionIcon}>
                    <Ionicons
                      name={option.icon}
                      size={20}
                      color={option.comingSoon ? colors.textSecondary : colors.primary}
                    />
                  </View>

                  <View style={styles.paymentOptionContent}>
                    <Text style={styles.paymentOptionTitle}>
                      {option.title}
                    </Text>
                    <Text style={styles.paymentOptionSubtitle}>
                      {option.subtitle}
                    </Text>
                  </View>

                  {option.comingSoon ? (
                    <Text style={styles.paymentComingSoon}>Coming soon</Text>
                  ) : (
                    <View
                      style={[
                        styles.radioOuter,
                        isSelected && styles.radioOuterSelected,
                      ]}
                    >
                      {isSelected ? (
                        <View style={styles.radioInner} />
                      ) : null}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* -------------------------------- */}
        {/* PRICE DETAILS */}
        {/* -------------------------------- */}

        <View style={styles.section}>
          <View style={[styles.sectionHeader, styles.priceDetailsHeader]}>
            <View style={styles.sectionIcon}>
              <Ionicons
                name="receipt-outline"
                size={19}
                color={colors.primary}
              />
            </View>
            <Text style={styles.sectionTitle}>Price Details</Text>
          </View>

          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>
              Item Total ({checkoutItems.length}{' '}
              {checkoutItems.length === 1 ? 'Item' : 'Items'})
            </Text>

            <Text style={styles.priceValue}>
              {formatPrice(subtotal)}
            </Text>
          </View>

          {couponDiscount > 0 ? (
            <View style={styles.priceRow}>
              <Text style={styles.couponDiscountLabel}>
                Coupon Discount
              </Text>
              <Text style={styles.couponDiscount}>
                - {formatPrice(couponDiscount)}
              </Text>
            </View>
          ) : null}

          <View style={styles.priceRow}>
            <View style={styles.deliveryLabelRow}>
              <Text style={styles.priceLabel}>Delivery Charges</Text>
              <Pressable
                accessibilityLabel="Delivery charges information"
                onPress={() =>
                  Alert.alert(
                    'Delivery charges',
                    deliveryCharge === 0
                      ? 'Delivery is free for this order.'
                      : `Delivery charge: ${formatPrice(deliveryCharge)}.`
                  )
                }
              >
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>

            <Text
              style={[
                styles.priceValue,
                deliveryCharge === 0 && styles.freeText,
              ]}
            >
              {deliveryCharge === 0
                ? 'FREE'
                : formatPrice(deliveryCharge)}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>
              Total Amount
            </Text>

            <Text style={styles.totalValue}>
              {formatPrice(total)}
            </Text>
          </View>
        </View>

        <View
          style={styles.bottomSpace}
        />
      </ScrollView>

      {/* -------------------------------- */}
      {/* PLACE ORDER */}
      {/* -------------------------------- */}

      <View style={styles.bottomBar}>
        <View>
          <Text
            style={styles.bottomLabel}
          >
            Total Payable
          </Text>

          <Text
            style={styles.bottomTotal}
          >
            {formatPrice(total)}
          </Text>
        </View>

        <Pressable
          style={[
            styles.placeOrderButton,

            (!selectedAddress ||
              placingOrder) &&
              styles.placeOrderDisabled,
          ]}
          onPress={
            handlePlaceOrder
          }
          disabled={
            placingOrder ||
            !selectedAddress
          }
        >
          {placingOrder ? (
            <ActivityIndicator
              size="small"
              color={colors.white}
            />
          ) : (
            <>
              <Text
                style={
                  styles.placeOrderText
                }
              >
                {selectedAddress
                  ? 'Place Order'
                  : 'Add Address'}
              </Text>

              <Ionicons
                name={
                  selectedAddress
                    ? 'arrow-forward'
                    : 'location-outline'
                }
                size={18}
                color={
                  colors.white
                }
              />
            </>
          )}
        </Pressable>
      </View>
      </KeyboardAvoidingView>

      <Modal
        visible={couponSheetVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCouponSheetVisible(false)}
      >
        <View style={styles.couponModalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setCouponSheetVisible(false)}
            accessibilityLabel="Close coupon sheet"
          />

          <View style={styles.couponSheet}>
            <View style={styles.couponSheetHandle} />

            <View style={styles.couponSheetHeader}>
              <Text style={styles.couponSheetTitle}>Apply Coupon</Text>
              <Pressable
                onPress={() => setCouponSheetVisible(false)}
                hitSlop={10}
                accessibilityLabel="Close coupons"
              >
                <Ionicons
                  name="close"
                  size={28}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.couponSheetContent}
            >
              <CouponApplication
                placement="checkout"
                subtotal={subtotal}
                coupon={effectiveCoupon}
                onChange={setAppliedCoupon}
                variantId={isBuyNow ? checkoutItems[0]?.variantId : null}
                quantity={isBuyNow ? buyNowQuantity : null}
                contextKey={couponContextKey}
                persist={!isBuyNow}
                showHeading={false}
                compact
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={orderSuccessVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setOrderSuccessVisible(false);
          router.replace('/(tabs)');
        }}
      >
        <View style={styles.successModalBackdrop}>
          <View style={styles.successModalCard}>
            <View style={styles.successIconCircle}>
              <Ionicons name="checkmark" size={34} color="#FFFFFF" />
            </View>
            <Text style={styles.successModalTitle}>Order placed successfully!</Text>
            <Text style={styles.successModalMessage}>
              {orderSuccessMessage}
            </Text>
            <Pressable
              style={styles.successPrimaryButton}
              onPress={() => {
                setOrderSuccessVisible(false);
                router.replace('/orders');
              }}
            >
              <Text style={styles.successPrimaryButtonText}>View Orders</Text>
            </Pressable>
            <Pressable
              style={styles.successSecondaryButton}
              onPress={() => {
                setOrderSuccessVisible(false);
                router.replace('/(tabs)');
              }}
            >
              <Text style={styles.successSecondaryButtonText}>Continue Shopping</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// =========================================
// STYLES
// =========================================

const styles = StyleSheet.create({
  successModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 24, 22, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  successModalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 22,
    padding: 26,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 10,
  },
  successIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  successModalTitle: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  successModalMessage: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary || '#667085',
    textAlign: 'center',
    marginBottom: 24,
  },
  successPrimaryButton: {
    width: '100%',
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    marginBottom: 10,
    paddingHorizontal: 16,
  },
  successPrimaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  successSecondaryButton: {
    width: '100%',
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4F5F3',
    paddingHorizontal: 16,
  },
  successSecondaryButtonText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  couponModalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(24, 28, 26, 0.62)',
  },
  couponSheet: {
    maxHeight: '84%',
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: 22,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.white,
  },
  couponSheetHandle: {
    alignSelf: 'center',
    width: 38,
    height: 5,
    marginBottom: 20,
    borderRadius: 3,
    backgroundColor: '#A5A5A5',
  },
  couponSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  couponSheetTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.primary,
  },
  couponSheetContent: {
    paddingBottom: 10,
  },
  container: {
    flex: 1,
    backgroundColor:
      colors.background,
  },

  header: {
    minHeight: 56,
    marginHorizontal: 16,
    marginTop: 4,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 17,
    backgroundColor: colors.white,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent:
      'center',
    backgroundColor: colors.background,
  },

  headerHeading: {
    flex: 1,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },

  secureHeaderBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
  },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },

  section: {
    marginBottom: 12,
    padding: 13,
    borderRadius: 19,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#F0ECE5',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.055,
    shadowRadius: 8,
    elevation: 2,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },

  sectionHeaderText: {
    flex: 1,
  },

  sectionIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 10,
    alignItems: 'center',
    justifyContent:
      'center',
    backgroundColor: '#EEF5E9',
  },

  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.2,
  },

  sectionSubtitle: {
    marginTop: 3,
    fontSize: 10,
    color:
      colors.textSecondary,
  },

  orderSummaryTitle: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },

  itemCount: {
    fontSize: 12,
    color: colors.textSecondary,
  },

  editItemsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 6,
  },

  couponSection: {
    minHeight: 66,
    marginBottom: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#F0ECE5',
    backgroundColor: colors.white,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.055,
    shadowRadius: 8,
    elevation: 2,
  },

  couponSectionContent: {
    flex: 1,
  },

  appliedCouponSummary: {
    marginTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  appliedCouponSummaryText: {
    flex: 1,
    fontSize: 10,
    fontWeight: '600',
    color: '#278A3D',
  },

  // -----------------------------------------
  // ADDRESS
  // -----------------------------------------

  addressLoading: {
    minHeight: 90,
    alignItems: 'center',
    justifyContent:
      'center',
  },

  addressLoadingText: {
    marginTop: 8,
    fontSize: 12,
    color:
      colors.textSecondary,
  },

  addressErrorBox: {
    padding: 14,
    borderRadius: 14,
    flexDirection: 'row',
    backgroundColor:
      colors.background,
    borderWidth: 1,
    borderColor:
      colors.border,
  },

  addressErrorContent: {
    flex: 1,
    marginLeft: 10,
  },

  addressErrorTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },

  addressErrorText: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 17,
    color:
      colors.textSecondary,
  },

  retryButton: {
    marginTop: 10,
    alignSelf: 'flex-start',
  },

  retryButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },

  noAddressBox: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 12,
  },

  noAddressIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent:
      'center',
    backgroundColor:
      colors.cream,
  },

  noAddressTitle: {
    marginTop: 12,
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },

  noAddressText: {
    marginTop: 5,
    fontSize: 11,
    lineHeight: 17,
    color:
      colors.textSecondary,
    textAlign: 'center',
  },

  addAddressButton: {
    marginTop: 15,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent:
      'center',
    gap: 7,
    backgroundColor:
      colors.primary,
  },

  addAddressButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.white,
  },

  addressCard: {
    paddingHorizontal: 48,
    paddingBottom: 2,
  },

  addressCardSelected: {
    borderColor:
      colors.primary,
    borderWidth: 1.5,
  },

  addressCardTop: {
    flexDirection: 'row',
  },

  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginTop: 2,
    alignItems: 'center',
    justifyContent:
      'center',
    borderWidth: 1.5,
    borderColor:
      colors.border,
  },

  radioOuterSelected: {
    borderColor:
      colors.primary,
  },

  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor:
      colors.primary,
  },

  addressMain: {
    flex: 1,
    marginLeft: 11,
  },

  addressNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },

  addressRecipient: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },

  defaultBadge: {
    marginLeft: 7,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    backgroundColor:
      colors.cream,
  },

  defaultBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: colors.primary,
  },

  addressLabel: {
    marginTop: 4,
    fontSize: 10,
    fontWeight: '600',
    color:
      colors.textSecondary,
  },

  addressText: {
    marginTop: 3,
    fontSize: 11,
    lineHeight: 17,
    color:
      colors.textSecondary,
  },

  addressPhone: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '600',
    color: colors.text,
  },

  selectedAddressFooter: {
    marginTop: 12,
    paddingTop: 11,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor:
      colors.border,
  },

  selectedAddressText: {
    marginLeft: 5,
    fontSize: 10,
    fontWeight: '600',
    color: colors.primary,
  },

  editButton: {
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor:
      colors.cream,
  },

  editButtonText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },

  addNewAddressButton: {
    minHeight: 64,
    paddingHorizontal: 12,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor:
      colors.primary,
  },

  addNewAddressIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent:
      'center',
    backgroundColor:
      colors.cream,
  },

  addNewAddressTitle: {
    marginLeft: 10,
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },

  addNewAddressSubtitle: {
    marginLeft: 10,
    marginTop: 3,
    fontSize: 10,
    color:
      colors.textSecondary,
  },

  addNewAddressArrow: {
    marginLeft: 'auto',
  },

  // -----------------------------------------
  // PRODUCTS
  // -----------------------------------------

  productRow: {
    minHeight: 68,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor:
      colors.border,
  },

  productImageBox: {
    width: 45,
    height: 45,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent:
      'center',
    backgroundColor:
      colors.cream,
    overflow: 'hidden',
  },

  productImage: {
    width: '100%',
    height: '100%',
  },

  productInfo: {
    flex: 1,
    paddingHorizontal: 10,
  },

  productName: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    color: colors.text,
  },

  variant: {
    marginTop: 3,
    fontSize: 10,
    color:
      colors.textSecondary,
  },

  quantity: {
    marginTop: 4,
    fontSize: 10,
    color:
      colors.textSecondary,
  },

  buyNowQuantityControls: {
    marginTop: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.background,
  },

  buyNowQuantityButton: {
    width: 30,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },

  buyNowQuantityButtonDisabled: {
    opacity: 0.35,
  },

  buyNowQuantityButtonText: {
    fontSize: 17,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.text,
  },

  buyNowQuantityValue: {
    minWidth: 28,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
  },

  productPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },

  // -----------------------------------------
  // PAYMENT METHOD
  // -----------------------------------------

  paymentOption: {
    minHeight: 51,
    paddingHorizontal: 7,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },

  paymentOptions: {
    marginTop: -7,
  },

  paymentOptionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderRadius: 11,
    marginVertical: 3,
  },

  paymentOptionLast: {
    borderBottomWidth: 0,
  },

  paymentOptionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },

  paymentOptionContent: {
    flex: 1,
    marginLeft: 8,
  },

  paymentOptionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },

  paymentOptionSubtitle: {
    marginTop: 2,
    fontSize: 10,
    color: colors.textSecondary,
  },

  paymentOptionUnavailable: {
    opacity: 0.72,
  },

  paymentComingSoon: {
    fontSize: 8,
    fontWeight: '600',
    color: colors.textSecondary,
  },

  // -----------------------------------------
  // PRICE
  // -----------------------------------------

  priceRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent:
      'space-between',
  },

  priceDetailsHeader: {
    marginBottom: 8,
  },

  priceLabel: {
    fontSize: 12,
    color: colors.text,
  },

  priceValue: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },

  couponDiscount: {
    fontSize: 12,
    fontWeight: '700',
    color: '#26734D',
  },

  couponDiscountLabel: {
    fontSize: 12,
    color: '#26734D',
  },

  deliveryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  freeText: {
    color: colors.primary,
  },

  divider: {
    height: 1,
    marginTop: 13,
    backgroundColor:
      colors.border,
  },

  totalRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent:
      'space-between',
  },

  totalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },

  totalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },

  bottomSpace: {
    height: 92,
  },

  // -----------------------------------------
  // BOTTOM BAR
  // -----------------------------------------

  bottomBar: {
    minHeight: 76,
    paddingHorizontal: 18,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent:
      'space-between',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor:
      colors.border,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: -5 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 8,
  },

  bottomLabel: {
    fontSize: 11,
    color:
      colors.textSecondary,
  },

  bottomTotal: {
    marginTop: 2,
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },

  placeOrderButton: {
    minWidth: 0,
    flex: 0.58,
    height: 48,
    paddingHorizontal: 20,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent:
      'center',
    gap: 9,
    backgroundColor:
      colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.18,
    shadowRadius: 9,
    elevation: 3,
  },

  placeOrderDisabled: {
    opacity: 0.65,
  },

  placeOrderText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.white,
  },

  // -----------------------------------------
  // EMPTY CART
  // -----------------------------------------

  emptyContainer: {
    flex: 1,
    paddingHorizontal: 30,
    alignItems: 'center',
    justifyContent:
      'center',
    backgroundColor:
      colors.background,
  },

  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent:
      'center',
    backgroundColor:
      colors.cream,
  },

  emptyTitle: {
    marginTop: 20,
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },

  emptyMessage: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 20,
    color:
      colors.textSecondary,
    textAlign: 'center',
  },

  shopButton: {
    marginTop: 24,
    paddingHorizontal: 24,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent:
      'center',
    backgroundColor:
      colors.primary,
  },

  shopButtonText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
  },

  registerButton: {
    marginTop: 12,
    paddingHorizontal: 24,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  registerButtonText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  backToCartButton: { marginTop: 18, padding: 8 },
  backToCartText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },

  compactAddressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },

  compactAddressTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },

  compactAddressLabel: {
    backgroundColor: '#F3F0E7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
  },

  compactAddressLabelText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#565656',
  },

  compactChangeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    paddingVertical: 6,
    paddingLeft: 8,
  },

  compactChangeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },

  compactAddressPhone: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: '500',
    color: colors.textSecondary,
  },

  compactAddressText: {
    fontSize: 11,
    lineHeight: 17,
    color: colors.textSecondary,
  },
});