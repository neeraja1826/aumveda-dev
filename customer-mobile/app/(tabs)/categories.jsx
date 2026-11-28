
import React, { useEffect, useState, useMemo } from 'react';

import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { getProducts } from '../../src/services/productService';
import { getCategories } from '../../src/services/categoryService';
import HomeHeader, { getCategoryPastelTheme } from '../../src/components/home/HomeHeader';
import ProductCard from '../../src/components/home/ProductCard';
import FAQChatbot from '../../src/components/chatbot/FAQChatbot';
import { colors } from '../../src/theme/colors';

export default function CategoriesScreen() {
  const router = useRouter();

  const {
    categoryId: routeCategoryId,
    categoryName: routeCategoryName,
  } = useLocalSearchParams();

  const paramCategoryId = Array.isArray(routeCategoryId)
    ? routeCategoryId[0]
    : routeCategoryId;

  const paramCategoryName = Array.isArray(routeCategoryName)
    ? routeCategoryName[0]
    : routeCategoryName;

  const initialCategoryId =
    paramCategoryId && paramCategoryId !== 'all'
      ? String(paramCategoryId)
      : '';

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);

  const [selectedCategoryId, setSelectedCategoryId] =
    useState(initialCategoryId);

  const [selectedCategoryName, setSelectedCategoryName] =
    useState(paramCategoryName || 'All Products');

  const activeTheme = useMemo(
    () => getCategoryPastelTheme(selectedCategoryName, 0),
    [selectedCategoryName]
  );

  const [selectedSubcategoryId, setSelectedSubcategoryId] =
    useState('');

  const [selectedSubcategoryName, setSelectedSubcategoryName] =
    useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState('relevance');
  const [showFilters, setShowFilters] = useState(false);
  const [activeFilterTab, setActiveFilterTab] = useState('category');

  const [draftCategoryId, setDraftCategoryId] = useState(initialCategoryId);
  const [draftSubcategoryId, setDraftSubcategoryId] = useState('');
  const [draftMinPrice, setDraftMinPrice] = useState('');
  const [draftMaxPrice, setDraftMaxPrice] = useState('');
  const [draftMinRating, setDraftMinRating] = useState(0);
  const [draftInStockOnly, setDraftInStockOnly] = useState(false);
  const [draftSortBy, setDraftSortBy] = useState('relevance');

  const [loadingProducts, setLoadingProducts] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Sync the selected filter when navigation supplies a category.
  const [prevParamCategoryId, setPrevParamCategoryId] =
    useState(paramCategoryId);
  if (prevParamCategoryId !== paramCategoryId) {
    setPrevParamCategoryId(paramCategoryId);
    const nextId =
      paramCategoryId && paramCategoryId !== 'all'
        ? String(paramCategoryId)
        : '';
    setSelectedCategoryId(nextId);
    setSelectedCategoryName(
      nextId ? paramCategoryName || 'Products' : 'All Products'
    );
    setSelectedSubcategoryId('');
    setSelectedSubcategoryName('');
    setDraftCategoryId(nextId);
    setDraftSubcategoryId('');
  }

  // Load categories for the filter row.
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const data = await getCategories();

        setCategories(Array.isArray(data) ? data : []);
      } catch (err) {
        console.log('Categories loading error:', err);
        setCategories([]);
      }
    };

    loadCategories();
  }, []);

  // Load all products, or products from the selected category.
  useEffect(() => {
    let cancelled = false;

    const loadProducts = async () => {
      try {
        setLoadingProducts(true);
        setError('');

        const data = await getProducts({
          categoryId: selectedCategoryId || undefined,
          subcategoryId: selectedSubcategoryId || undefined,
          limit: 50,
          offset: 0,
        });

        if (!cancelled) {
          setProducts(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.log('Products loading error:', err);

        if (!cancelled) {
          setProducts([]);
          setError('Unable to load products. Please try again.');
        }
      } finally {
        if (!cancelled) {
          setLoadingProducts(false);
        }
      }
    };

    loadProducts();

    return () => {
      cancelled = true;
    };
  }, [selectedCategoryId, selectedSubcategoryId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setError('');

    const [categoryResult, productResult] = await Promise.allSettled([
      getCategories(),
      getProducts({
        categoryId: selectedCategoryId || undefined,
        subcategoryId: selectedSubcategoryId || undefined,
        limit: 50,
        offset: 0,
      }),
    ]);

    if (categoryResult.status === 'fulfilled') {
      setCategories(
        Array.isArray(categoryResult.value) ? categoryResult.value : []
      );
    } else {
      console.error('Categories refresh error:', categoryResult.reason);
    }

    if (productResult.status === 'fulfilled') {
      setProducts(
        Array.isArray(productResult.value) ? productResult.value : []
      );
    } else {
      console.error('Products refresh error:', productResult.reason);
      setError('Unable to load products. Please try again.');
    }

    setRefreshing(false);
  };

  const getCategoryId = (category) =>
    category?.id ?? category?.category_id;

  const getCategoryName = (category) =>
    category?.name ??
    category?.category_name ??
    category?.title ??
    'Category';

  const selectCategory = (category) => {
    const id = getCategoryId(category);
    const nextId = id == null || String(id) === 'all' ? '' : String(id);

    setSelectedCategoryId(nextId);
    setSelectedCategoryName(
      nextId ? getCategoryName(category) : 'All Products'
    );
    setSelectedSubcategoryId('');
    setSelectedSubcategoryName('');
  };

  const selectedParentCategory = categories.find(
    (category) =>
      String(getCategoryId(category)) === String(selectedCategoryId)
  );
  const subcategories = (selectedParentCategory?.subcategories || [])
    .filter((category) => getCategoryId(category) != null)
    .slice(0, 5);

  const filteredProducts = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();

    return products
      .filter((product) => {
        const matchesSearch =
          !term ||
          [
            product.name,
            product.slug,
            product.description,
            product.short_description,
          ].some((value) =>
            String(value ?? '').toLowerCase().includes(term)
          );
        const price = Number(product.price || 0);

        return (
          matchesSearch &&
          (minPrice === '' || price >= Number(minPrice)) &&
          (maxPrice === '' || price <= Number(maxPrice)) &&
          (minRating === 0 ||
            Number(product.rating || 0) >= minRating) &&
          (!inStockOnly || product.in_stock)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'price_low') {
          return Number(a.price || 0) - Number(b.price || 0);
        }

        if (sortBy === 'price_high') {
          return Number(b.price || 0) - Number(a.price || 0);
        }

        return 0;
      });
  }, [
    inStockOnly,
    maxPrice,
    minPrice,
    minRating,
    products,
    searchQuery,
    sortBy,
  ]);

  const openFilters = (tab = 'category') => {
    setDraftCategoryId(selectedCategoryId);
    setDraftSubcategoryId(selectedSubcategoryId);
    setDraftMinPrice(minPrice);
    setDraftMaxPrice(maxPrice);
    setDraftMinRating(minRating);
    setDraftInStockOnly(inStockOnly);
    setDraftSortBy(sortBy);
    setActiveFilterTab(tab);
    setShowFilters(true);
  };

  const applyFilters = () => {
    const parent = categories.find(
      (category) =>
        String(getCategoryId(category)) === String(draftCategoryId)
    );
    const subcategory = parent?.subcategories?.find(
      (category) =>
        String(getCategoryId(category)) === String(draftSubcategoryId)
    );

    setSelectedCategoryId(draftCategoryId);
    setSelectedCategoryName(
      parent ? getCategoryName(parent) : 'All Products'
    );
    setSelectedSubcategoryId(draftSubcategoryId);
    setSelectedSubcategoryName(
      subcategory ? getCategoryName(subcategory) : ''
    );
    setMinPrice(draftMinPrice);
    setMaxPrice(draftMaxPrice);
    setMinRating(draftMinRating);
    setInStockOnly(draftInStockOnly);
    setSortBy(draftSortBy);
    setShowFilters(false);
  };

  const clearDraftFilters = () => {
    setDraftCategoryId('');
    setDraftSubcategoryId('');
    setDraftMinPrice('');
    setDraftMaxPrice('');
    setDraftMinRating(0);
    setDraftInStockOnly(false);
    setDraftSortBy('relevance');
  };

  const renderListHeader = () => (
    <>
      <View style={styles.resultsHeader}>
        <View style={styles.resultsLeft}>
          <Ionicons name="leaf" size={13} color="#C89B48" />
          <Text style={styles.resultsTitle}>
            {selectedSubcategoryName || selectedCategoryName || 'All Products'}
          </Text>
        </View>

        <View style={styles.countBadge}>
          <Text style={styles.countText}>
            {loadingProducts
              ? 'Loading...'
              : `${filteredProducts.length} Products`}
          </Text>
        </View>
      </View>
    </>
  );

  const renderProduct = ({ item }) => (
    <ProductCard
      product={item}
      onPress={() => {
        if (item?.slug) {
          router.push(`/products/${item.slug}`);
        }
      }}
    />
  );

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        selectedCategoryId && {
          backgroundColor: activeTheme.statusBarColor,
        },
      ]}
      edges={['top']}
    >
      <HomeHeader
        categories={categories}
        selectedCategoryId={selectedCategoryId || 'all'}
        onSelectCategory={selectCategory}
      />

      <View style={styles.topControls}>

        {selectedCategoryId && subcategories.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.subcategoryFilters}
          >
            <Pressable
              style={[
                styles.subcategoryChip,
                !selectedSubcategoryId && styles.subcategoryChipSelected,
              ]}
              onPress={() => {
                setSelectedSubcategoryId('');
                setSelectedSubcategoryName('');
              }}
            >
              <Text
                style={[
                  styles.subcategoryChipText,
                  !selectedSubcategoryId &&
                    styles.subcategoryChipTextSelected,
                ]}
              >
                All
              </Text>
            </Pressable>

            {subcategories.map((subcategory) => {
              const id = String(getCategoryId(subcategory));
              const isSelected = selectedSubcategoryId === id;

              return (
                <Pressable
                  key={id}
                  style={[
                    styles.subcategoryChip,
                    isSelected && styles.subcategoryChipSelected,
                  ]}
                  onPress={() => {
                    setSelectedSubcategoryId(id);
                    setSelectedSubcategoryName(getCategoryName(subcategory));
                  }}
                >
                  <Text
                    style={[
                      styles.subcategoryChipText,
                      isSelected && styles.subcategoryChipTextSelected,
                    ]}
                  >
                    {getCategoryName(subcategory)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      <FlatList
        key="products-grid"
        data={filteredProducts}
        ListHeaderComponent={renderListHeader}
        renderItem={renderProduct}
        keyExtractor={(item, index) =>
          String(item?.id ?? item?.slug ?? index)
        }
        numColumns={2}
        columnWrapperStyle={styles.productRow}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListEmptyComponent={
          loadingProducts && !refreshing ? (
            <View style={styles.stateContainer}>
              <ActivityIndicator
                size="large"
                color={colors.primary}
              />
              <Text style={styles.stateText}>
                Loading products...
              </Text>
            </View>
          ) : (
            <View style={styles.stateContainer}>
              <Ionicons
                name={error ? 'alert-circle-outline' : 'leaf-outline'}
                size={38}
                color={colors.primary}
              />

              <Text style={styles.emptyTitle}>
                {error ? 'Something went wrong' : 'No products found'}
              </Text>

              <Text style={styles.stateText}>
                {error ||
                  (searchQuery.trim()
                    ? 'Try another search or adjust your filters.'
                    : 'There are no products available in this category yet.')}
              </Text>

              {error ? (
                <Pressable
                  style={styles.retryButton}
                  onPress={() => {
                    setSelectedCategoryId((current) => current);
                    setError('');
                    setLoadingProducts(true);
                    // Trigger a fresh load by changing the filter.
                    setSelectedCategoryId((current) => current);
                  }}
                >
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              ) : null}
            </View>
          )
        }
      />

      <View style={styles.bottomFilterBar}>
        <Pressable
          style={styles.bottomFilterButton}
          onPress={() => openFilters('category')}
        >
          <Ionicons name="options-outline" size={18} color="#26352D" />
          <Text style={styles.bottomFilterButtonText}>FILTER</Text>
        </Pressable>

        <View style={styles.bottomBarDivider} />

        <Pressable
          style={styles.bottomFilterButton}
          onPress={() => openFilters('sort')}
        >
          <Ionicons
            name="swap-vertical-outline"
            size={18}
            color="#26352D"
          />
          <Text style={styles.bottomFilterButtonText}>SORT BY</Text>
        </Pressable>
      </View>

      <Modal
        visible={showFilters}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFilters(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close filters"
            style={styles.modalBackdrop}
            onPress={() => setShowFilters(false)}
          />

          <View style={styles.filterModal}>
            <View style={styles.modalHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalHeading}>Filters &amp; Sorting</Text>
              <Pressable
                onPress={clearDraftFilters}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.clearFiltersPill,
                  pressed && styles.footerButtonPressed,
                ]}
              >
                <Text style={styles.clearFiltersText}>CLEAR ALL</Text>
              </Pressable>
            </View>

            <View style={styles.modalDivider} />

            <View style={styles.filterContent}>
              <View style={styles.filterSidebar}>
                {[
                  { label: 'Category', value: 'category', icon: 'apps-outline' },
                  { label: 'Price', value: 'price', icon: 'cash-outline' },
                  { label: 'Rating', value: 'rating', icon: 'star-outline' },
                  { label: 'Stock', value: 'availability', icon: 'cube-outline' },
                  { label: 'Sort By', value: 'sort', icon: 'swap-vertical-outline' },
                ].map((tab) => {
                  const isTabActive = activeFilterTab === tab.value;
                  return (
                    <Pressable
                      key={tab.value}
                      style={[
                        styles.filterTab,
                        isTabActive && styles.activeFilterTab,
                      ]}
                      onPress={() => setActiveFilterTab(tab.value)}
                    >
                      <View
                        style={[
                          styles.filterTabIconWrap,
                          isTabActive && styles.filterTabIconWrapActive,
                        ]}
                      >
                        <Ionicons
                          name={tab.icon}
                          size={14}
                          color={isTabActive ? '#123D2B' : '#77776E'}
                        />
                      </View>
                      <Text
                        style={[
                          styles.filterTabText,
                          isTabActive && styles.activeFilterTabText,
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <ScrollView
                style={styles.filterOptions}
                contentContainerStyle={styles.filterOptionsContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {activeFilterTab === 'category' && (
                  <View>
                    <Text style={styles.filterSectionTitle}>Main Category</Text>
                    <Text style={styles.filterHelperText}>
                      Select a collection to refine your results
                    </Text>

                    <Pressable
                      style={[
                        styles.filterChoice,
                        !draftCategoryId && styles.filterChoiceSelected,
                      ]}
                      onPress={() => {
                        setDraftCategoryId('');
                        setDraftSubcategoryId('');
                      }}
                    >
                      <Text
                        style={[
                          styles.filterChoiceText,
                          !draftCategoryId && styles.filterChoiceTextSelected,
                        ]}
                      >
                        All Products
                      </Text>
                      <Ionicons
                        name={
                          !draftCategoryId
                            ? 'radio-button-on'
                            : 'radio-button-off'
                        }
                        size={19}
                        color={!draftCategoryId ? '#123D2B' : '#8A938A'}
                      />
                    </Pressable>

                    {categories.map((category) => {
                      const categoryId = getCategoryId(category);
                      if (categoryId == null) return null;

                      const categoryIdString = String(categoryId);
                      const isSelected =
                        draftCategoryId === categoryIdString;
                      const categorySubcategories = (
                        category?.subcategories || []
                      ).filter((subcategory) => getCategoryId(subcategory) != null);

                      return (
                        <View key={categoryIdString}>
                          <Pressable
                            style={[
                              styles.filterChoice,
                              isSelected && styles.filterChoiceSelected,
                            ]}
                            onPress={() => {
                              setDraftCategoryId(categoryIdString);
                              setDraftSubcategoryId('');
                            }}
                          >
                            <Text
                              style={[
                                styles.filterChoiceText,
                                isSelected && styles.filterChoiceTextSelected,
                              ]}
                            >
                              {getCategoryName(category)}
                            </Text>
                            <Ionicons
                              name={
                                isSelected
                                  ? 'radio-button-on'
                                  : 'radio-button-off'
                              }
                              size={19}
                              color={isSelected ? '#123D2B' : '#8A938A'}
                            />
                          </Pressable>
                          {isSelected && categorySubcategories.map((subcategory) => {
                            const subcategoryId = String(getCategoryId(subcategory));
                            const isSubcategorySelected =
                              draftSubcategoryId === subcategoryId;

                            return (
                              <Pressable
                                key={subcategoryId}
                                style={[
                                  styles.filterChoice,
                                  styles.subcategoryChoice,
                                  isSubcategorySelected &&
                                    styles.filterChoiceSelected,
                                ]}
                                onPress={() =>
                                  setDraftSubcategoryId(subcategoryId)
                                }
                              >
                                <Text
                                  style={[
                                    styles.filterChoiceText,
                                    isSubcategorySelected &&
                                      styles.filterChoiceTextSelected,
                                  ]}
                                >
                                  {getCategoryName(subcategory)}
                                </Text>
                                <Ionicons
                                  name={
                                    isSubcategorySelected
                                      ? 'radio-button-on'
                                      : 'radio-button-off'
                                  }
                                  size={19}
                                  color={
                                    isSubcategorySelected
                                      ? '#123D2B'
                                      : '#8A938A'
                                  }
                                />
                              </Pressable>
                            );
                          })}
                        </View>
                      );
                    })}
                  </View>
                )}

                {activeFilterTab === 'price' && (
                  <View>
                    <Text style={styles.filterSectionTitle}>Price Range</Text>
                    <Text style={styles.filterHelperText}>
                      Enter your preferred budget
                    </Text>

                    <View style={styles.priceInputRow}>
                      <TextInput
                        style={styles.priceInput}
                        placeholder="Min ₹"
                        placeholderTextColor="#99958A"
                        keyboardType="numeric"
                        value={draftMinPrice}
                        onChangeText={setDraftMinPrice}
                      />
                      <Text style={styles.priceSeparator}>to</Text>
                      <TextInput
                        style={styles.priceInput}
                        placeholder="Max ₹"
                        placeholderTextColor="#99958A"
                        keyboardType="numeric"
                        value={draftMaxPrice}
                        onChangeText={setDraftMaxPrice}
                      />
                    </View>

                    {[
                      { label: 'Under ₹500', min: '', max: '500' },
                      { label: '₹500 – ₹1,000', min: '500', max: '1000' },
                      { label: '₹1,000 – ₹2,000', min: '1000', max: '2000' },
                      { label: 'Above ₹2,000', min: '2000', max: '' },
                    ].map((range) => {
                      const isRangeSelected =
                        draftMinPrice === range.min &&
                        draftMaxPrice === range.max;
                      return (
                        <Pressable
                          key={range.label}
                          style={[
                            styles.filterChoice,
                            isRangeSelected && styles.filterChoiceSelected,
                          ]}
                          onPress={() => {
                            setDraftMinPrice(range.min);
                            setDraftMaxPrice(range.max);
                          }}
                        >
                          <Text
                            style={[
                              styles.filterChoiceText,
                              isRangeSelected && styles.filterChoiceTextSelected,
                            ]}
                          >
                            {range.label}
                          </Text>
                          <Ionicons
                            name={
                              isRangeSelected
                                ? 'radio-button-on'
                                : 'radio-button-off'
                            }
                            size={19}
                            color={isRangeSelected ? '#123D2B' : '#8A938A'}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                {activeFilterTab === 'rating' && (
                  <View>
                    <Text style={styles.filterSectionTitle}>
                      Customer Rating
                    </Text>
                    <Text style={styles.filterHelperText}>
                      Show products with this rating or higher
                    </Text>
                    {[4, 3, 2, 0].map((rating) => {
                      const isRatingSelected = draftMinRating === rating;
                      return (
                        <Pressable
                          key={rating}
                          style={[
                            styles.filterChoice,
                            isRatingSelected && styles.filterChoiceSelected,
                          ]}
                          onPress={() => setDraftMinRating(rating)}
                        >
                          <Text
                            style={[
                              styles.filterChoiceText,
                              isRatingSelected && styles.filterChoiceTextSelected,
                            ]}
                          >
                            {rating === 0 ? 'All Ratings' : `${rating}★ & above`}
                          </Text>
                          <Ionicons
                            name={
                              isRatingSelected
                                ? 'radio-button-on'
                                : 'radio-button-off'
                            }
                            size={19}
                            color={isRatingSelected ? '#123D2B' : '#8A938A'}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                {activeFilterTab === 'availability' && (
                  <View>
                    <Text style={styles.filterSectionTitle}>Availability</Text>
                    <Text style={styles.filterHelperText}>
                      Choose ready-to-ship remedies
                    </Text>
                    <Pressable
                      style={[
                        styles.filterChoice,
                        draftInStockOnly && styles.filterChoiceSelected,
                      ]}
                      onPress={() =>
                        setDraftInStockOnly((previous) => !previous)
                      }
                    >
                      <Text
                        style={[
                          styles.filterChoiceText,
                          draftInStockOnly && styles.filterChoiceTextSelected,
                        ]}
                      >
                        In Stock Only
                      </Text>
                      <Ionicons
                        name={
                          draftInStockOnly ? 'checkbox' : 'square-outline'
                        }
                        size={21}
                        color={draftInStockOnly ? '#123D2B' : '#8A938A'}
                      />
                    </Pressable>
                  </View>
                )}

                {activeFilterTab === 'sort' && (
                  <View>
                    <Text style={styles.filterSectionTitle}>
                      Sort Products By
                    </Text>
                    <Text style={styles.filterHelperText}>
                      Order your Ayurvedic catalog
                    </Text>
                    {[
                      { label: 'Recommended', value: 'relevance' },
                      { label: 'Price: Low to High', value: 'price_low' },
                      { label: 'Price: High to Low', value: 'price_high' },
                    ].map((option) => {
                      const isSortSelected = draftSortBy === option.value;
                      return (
                        <Pressable
                          key={option.value}
                          style={[
                            styles.filterChoice,
                            isSortSelected && styles.filterChoiceSelected,
                          ]}
                          onPress={() => setDraftSortBy(option.value)}
                        >
                          <Text
                            style={[
                              styles.filterChoiceText,
                              isSortSelected && styles.filterChoiceTextSelected,
                            ]}
                          >
                            {option.label}
                          </Text>
                          <Ionicons
                            name={
                              isSortSelected
                                ? 'radio-button-on'
                                : 'radio-button-off'
                            }
                            size={19}
                            color={isSortSelected ? '#123D2B' : '#8A938A'}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </ScrollView>
            </View>

            <View style={styles.modalFooter}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close filters"
                style={({ pressed }) => [
                  styles.closeFiltersButton,
                  pressed && styles.footerButtonPressed,
                ]}
                onPress={() => setShowFilters(false)}
              >
                <Ionicons name="close" size={17} color="#26352D" />
                <Text style={styles.closeFiltersText}>CLOSE</Text>
              </Pressable>
              <View style={styles.footerInfo}>
                <Text style={styles.footerCount}>
                  {filteredProducts.length} products
                </Text>
                <Text style={styles.footerSubtext}>
                  Available with current filters
                </Text>
              </View>
              <Pressable
                style={({ pressed }) => [
                  styles.applyButton,
                  pressed && styles.footerButtonPressed,
                ]}
                onPress={applyFilters}
              >
                <Text style={styles.applyButtonText}>APPLY FILTERS</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <FAQChatbot />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8F6F0',
  },

  listContent: {
    paddingBottom: 100,
    paddingHorizontal: 16,
  },

  topControls: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },

  searchBox: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E3DDD1',
    backgroundColor: '#FFFFFF',
    gap: 9,
  },

  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    fontSize: 14,
    color: '#26352D',
  },

  subcategoryFilters: {
    paddingTop: 12,
    gap: 8,
  },

  subcategoryChip: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCD8CC',
    backgroundColor: '#FFFFFF',
  },

  subcategoryChipSelected: {
    borderColor: '#355641',
    backgroundColor: '#355641',
  },

  subcategoryChipText: {
    color: '#355641',
    fontSize: 12,
    fontWeight: '600',
  },

  subcategoryChipTextSelected: {
    color: '#FFFFFF',
  },

  bottomFilterBar: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E8E4DC',
    paddingHorizontal: 12,
    paddingBottom: 4,
    elevation: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
  },

  bottomFilterButton: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  bottomFilterButtonText: {
    color: '#26352D',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  bottomBarDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E3DDD1',
  },

  headerWrapper: {
    paddingTop: 10,
  },

  heroBanner: {
    backgroundColor: '#F1EFEA',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: '#E6E1D6',
    marginBottom: 14,
  },

  heroEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 5,
  },

  heroEyebrow: {
    fontSize: 10,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#A87E34',
  },

  heroTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontFamily: 'PlayfairSemiBold',
    fontWeight: '700',
    color: '#112D20',
    letterSpacing: 0.2,
  },

  heroSubtitle: {
    marginTop: 5,
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: 'InterRegular',
    color: '#68736B',
  },

  resultsHeader: {
    paddingTop: 18,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  resultsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 10,
  },

  resultsTitle: {
    fontSize: 16,
    fontFamily: 'PlayfairSemiBold',
    fontWeight: '700',
    color: '#142C1E',
  },

  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 63, 42, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(15, 63, 42, 0.12)',
  },

  countText: {
    fontSize: 11,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#0F3F2A',
  },

  productRow: {
    justifyContent: 'space-between',
    marginBottom: 14,
  },

  stateContainer: {
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },

  stateText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'InterRegular',
    textAlign: 'center',
    color: '#727B75',
  },

  emptyTitle: {
    fontSize: 18,
    fontFamily: 'PlayfairSemiBold',
    fontWeight: '700',
    color: '#163826',
  },

  retryButton: {
    marginTop: 8,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: '#0F3F2A',
  },

  retryText: {
    fontSize: 13,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#FFFFFF',
  },

  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(13, 31, 22, 0.44)',
    position: 'relative',
  },

  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },

  filterModal: {
    height: '82%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: '#EAE2D3',
    overflow: 'hidden',
    zIndex: 1,
    shadowColor: '#0D2D20',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 16,
  },

  modalHandle: {
    width: 42,
    height: 4.5,
    borderRadius: 4,
    backgroundColor: '#D6CCBC',
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 10,
  },

  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
  },

  modalHeading: {
    fontSize: 20,
    fontFamily: 'PlayfairSemiBold',
    fontWeight: '700',
    color: '#123D2B',
    letterSpacing: 0.2,
  },

  clearFiltersPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#EAD7B0',
    backgroundColor: '#FAF3E3',
  },

  clearFiltersText: {
    color: '#8C5915',
    fontSize: 10.5,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    letterSpacing: 0.7,
  },

  modalDivider: {
    height: 1,
    backgroundColor: '#EBE4D7',
  },

  filterContent: {
    flex: 1,
    flexDirection: 'row',
  },

  filterSidebar: {
    width: '34%',
    backgroundColor: '#F6F2E9',
    borderRightWidth: 1,
    borderRightColor: '#EAE2D3',
    paddingTop: 4,
  },

  filterTab: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    borderLeftWidth: 3.5,
    borderLeftColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(234, 226, 211, 0.5)',
  },

  activeFilterTab: {
    backgroundColor: '#FFFFFF',
    borderLeftColor: '#123D2B',
    borderTopWidth: 1,
    borderTopColor: '#EAE2D3',
    borderBottomColor: '#EAE2D3',
  },

  filterTabIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },

  filterTabIconWrapActive: {
    backgroundColor: '#EAF4EA',
  },

  filterTabText: {
    fontSize: 12,
    fontFamily: 'InterMedium',
    color: '#737068',
  },

  activeFilterTabText: {
    fontFamily: 'InterSemiBold',
    color: '#123D2B',
    fontWeight: '700',
  },

  filterOptions: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 18,
  },

  filterOptionsContent: {
    paddingBottom: 24,
  },

  filterSectionTitle: {
    fontSize: 17,
    fontFamily: 'PlayfairSemiBold',
    fontWeight: '700',
    color: '#123D2B',
    marginBottom: 4,
  },

  filterHelperText: {
    fontSize: 11.5,
    fontFamily: 'InterRegular',
    color: '#827E74',
    marginBottom: 16,
  },

  filterChoice: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#EFEAE0',
    backgroundColor: '#FCFBF8',
  },

  filterChoiceSelected: {
    borderColor: '#B8D4B9',
    backgroundColor: '#EEF6EE',
  },

  subcategoryChoice: {
    marginLeft: 12,
    paddingLeft: 13,
    borderLeftWidth: 2.5,
    borderLeftColor: '#C5DEC4',
  },

  filterChoiceText: {
    flex: 1,
    marginRight: 8,
    fontSize: 13,
    fontFamily: 'InterRegular',
    color: '#323833',
  },

  filterChoiceTextSelected: {
    fontFamily: 'InterSemiBold',
    fontWeight: '600',
    color: '#123D2B',
  },

  priceInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },

  priceInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: '#DED5C4',
    borderRadius: 12,
    paddingHorizontal: 11,
    fontSize: 12.5,
    fontFamily: 'InterMedium',
    color: '#123D2B',
    backgroundColor: '#FAF8F3',
  },

  priceSeparator: {
    color: '#7E7A70',
    fontFamily: 'InterMedium',
    fontSize: 12,
  },

  modalFooter: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: '#EAE2D3',
    backgroundColor: '#FFFFFF',
    shadowColor: '#0D2D20',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 6,
  },

  closeFiltersButton: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4DCCD',
    backgroundColor: '#FAF7F0',
  },

  closeFiltersText: {
    color: '#123D2B',
    fontFamily: 'InterSemiBold',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },

  footerButtonPressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },

  footerInfo: {
    flex: 1,
    paddingHorizontal: 2,
  },

  footerCount: {
    fontSize: 14.5,
    fontFamily: 'InterSemiBold',
    fontWeight: '700',
    color: '#123D2B',
  },

  footerSubtext: {
    fontSize: 10.5,
    fontFamily: 'InterRegular',
    color: '#7E7B72',
    marginTop: 2,
  },

  applyButton: {
    minWidth: 134,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: '#123D2B',
    shadowColor: '#123D2B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },

  applyButtonText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontFamily: 'InterSemiBold',
    fontWeight: '800',
    letterSpacing: 0.7,
  },
});
