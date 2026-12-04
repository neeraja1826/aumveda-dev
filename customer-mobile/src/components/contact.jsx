import React, { useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useCart } from '../context/CartContext';
import FAQChatbot from './chatbot/FAQChatbot';

const HERO_IMAGE = require('../../assets/contact/contact-hero.jpg');

const CONTACT_EMAIL = 'support@aumveda.com';
const CONTACT_PHONE = '+919876543210';
const CONTACT_PHONE_DISPLAY = '+91 98765 43210';
const WHATSAPP_URL = 'https://wa.me/919876543210';

const ENQUIRY_TOPICS = [
  'General Enquiry',
  'Order & Delivery',
  'Returns & Refunds',
  'Product Information',
  'Payment Support',
  'Other',
];

const FAQ_ITEMS = [
  {
    question: 'How can I track my order?',
    answer:
      'You can track your order anytime from the My Orders section in your account using your Order ID. Once dispatched, live tracking updates are also shared via notifications.',
  },
  {
    question: 'How can I cancel an order?',
    answer:
      'Orders can be cancelled before they are dispatched directly from your Order Details page, or by reaching out to our support team with your Order ID.',
  },
  {
    question: 'What is the return and refund policy?',
    answer:
      'Eligible unopened or damaged items can be requested for return or exchange within the return window shown on your order. Approved refunds are processed back to your original payment method.',
  },
  {
    question: 'What payment methods are supported?',
    answer:
      'We support major UPI apps, debit and credit cards, net banking, and Cash on Delivery (where available) through our secure checkout.',
  },
  {
    question: 'How can I report a damaged or defective product?',
    answer:
      'Please submit a message using the form above with your Order ID and issue details, or email support@aumveda.com with photos of the item and packaging for prompt assistance.',
  },
];

export default function Contact() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { cartCount } = useCart();
  const chatbotRef = useRef(null);

  const isCompact = width < 380;

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    enquiryType: '',
    orderId: '',
    message: '',
  });

  const [submitted, setSubmitted] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState(null);
  const [topicModalOpen, setTopicModalOpen] = useState(false);

  function handleBackOrHome() {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.push('/(tabs)');
  }

  function handleChange(field, value) {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));

    if (submitted) {
      setSubmitted(false);
    }
  }

  async function openExternalUrl(url, fallbackTitle, fallbackMessage) {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(fallbackTitle, fallbackMessage);
    }
  }

  async function handleSubmit() {
    if (!formData.name.trim()) {
      Alert.alert('Required', 'Please enter your full name.');
      return;
    }

    if (!formData.email.trim()) {
      Alert.alert('Required', 'Please enter your email address.');
      return;
    }

    if (!formData.enquiryType) {
      Alert.alert('Required', 'Please select an enquiry type.');
      return;
    }

    if (!formData.message.trim()) {
      Alert.alert('Required', 'Please enter your message.');
      return;
    }

    const topic = formData.enquiryType || 'General Enquiry';
    const orderPart = formData.orderId.trim();
    const subject = orderPart
      ? `[${topic}] Order ${orderPart} - AUMVEDA Support`
      : `[${topic}] AUMVEDA Customer Support`;

    const body = [
      `Name: ${formData.name}`,
      `Email: ${formData.email}`,
      `Phone: ${formData.phone || 'Not provided'}`,
      `Enquiry Type: ${topic}`,
      `Order ID: ${orderPart || 'Not provided'}`,
      '',
      'Message:',
      formData.message,
    ].join('\n');

    const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;

    setSubmitted(true);

    try {
      await Linking.openURL(mailto);
    } catch {
      Alert.alert(
        'Email App Unavailable',
        `Please write to us directly at ${CONTACT_EMAIL}.`
      );
    }
  }

  function toggleFaq(index) {
    setOpenFaqIndex((current) => (current === index ? null : index));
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

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flexOne}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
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
                '#F6F2E9',
                'rgba(246, 242, 233, 0.96)',
                'rgba(246, 242, 233, 0.72)',
                'rgba(246, 242, 233, 0.04)',
              ]}
              locations={[0, 0.43, 0.56, 0.76]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />

            <View style={styles.heroCopy}>
              <View style={styles.eyebrowRow}>
                <Text style={styles.eyebrowText}>CONTACT US</Text>
                <View style={styles.eyebrowLine} />
              </View>

              <Text
                style={[
                  styles.heroTitle,
                  isCompact && styles.heroTitleCompact,
                ]}
              >
                How Can We{'\n'}Help You?
              </Text>

              <Text style={styles.heroBody}>
                Have a question or need assistance? Our support team is here to
                help make your AUMVEDA shopping experience smooth and convenient.
              </Text>
            </View>
          </View>

          {/* =====================================================
              GET IN TOUCH (2x2 SUPPORT CARDS)
          ===================================================== */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Get in Touch</Text>
            <Text style={styles.sectionSubtitle}>
              Choose a support option that works best for you.
            </Text>

            <View style={styles.touchGridRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.supportCard,
                  pressed && styles.cardPressed,
                ]}
                onPress={() =>
                  openExternalUrl(
                    `mailto:${CONTACT_EMAIL}`,
                    'Email Unavailable',
                    `Please email us at ${CONTACT_EMAIL}`
                  )
                }
              >
                <View style={styles.supportIconPill}>
                  <Ionicons name="mail-outline" size={18} color="#194D2B" />
                </View>
                <View style={styles.supportCardCopy}>
                  <Text style={styles.supportCardTitle}>Email Support</Text>
                  <Text style={styles.supportCardDesc}>
                    For general enquiries and assistance.
                  </Text>
                  <Text
                    style={styles.supportCardLink}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.82}
                  >
                    {CONTACT_EMAIL}
                  </Text>
                </View>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.supportCard,
                  pressed && styles.cardPressed,
                ]}
                onPress={() =>
                  openExternalUrl(
                    `tel:${CONTACT_PHONE}`,
                    'Phone Unavailable',
                    `Please call ${CONTACT_PHONE_DISPLAY}`
                  )
                }
              >
                <View style={styles.supportIconPill}>
                  <Ionicons name="call-outline" size={18} color="#194D2B" />
                </View>
                <View style={styles.supportCardCopy}>
                  <Text style={styles.supportCardTitle}>Phone Support</Text>
                  <Text style={styles.supportCardDesc}>
                    For direct customer assistance.
                  </Text>
                  <Text style={styles.supportCardLink}>
                    {CONTACT_PHONE_DISPLAY}
                  </Text>
                </View>
              </Pressable>
            </View>

            <View style={styles.touchGridRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.supportCard,
                  pressed && styles.cardPressed,
                ]}
                onPress={() =>
                  openExternalUrl(
                    WHATSAPP_URL,
                    'WhatsApp Unavailable',
                    `Reach us on WhatsApp at ${CONTACT_PHONE_DISPLAY}`
                  )
                }
              >
                <View style={styles.supportIconPill}>
                  <Ionicons name="logo-whatsapp" size={18} color="#194D2B" />
                </View>
                <View style={styles.supportCardCopy}>
                  <Text style={styles.supportCardTitle}>WhatsApp Support</Text>
                  <Text style={styles.supportCardDesc}>
                    Get quick help on your questions.
                  </Text>
                  <Text style={styles.supportCardLink}>
                    {CONTACT_PHONE_DISPLAY}
                  </Text>
                </View>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.supportCard,
                  pressed && styles.cardPressed,
                ]}
                onPress={() => router.push('/orders')}
              >
                <View style={styles.supportIconPill}>
                  <Ionicons name="cube-outline" size={18} color="#194D2B" />
                </View>
                <View style={styles.supportCardCopy}>
                  <Text style={styles.supportCardTitle}>Order Assistance</Text>
                  <Text style={styles.supportCardDesc}>
                    For delivery, returns and order issues.
                  </Text>
                  <View style={styles.trackRow}>
                    <Text style={styles.supportCardLink}>Track Your Order</Text>
                    <Ionicons
                      name="arrow-forward"
                      size={12}
                      color="#194D2B"
                    />
                  </View>
                </View>
              </Pressable>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.chatbotCard,
                pressed && styles.cardPressed,
              ]}
              onPress={() => chatbotRef.current?.open()}
              accessibilityRole="button"
              accessibilityLabel="Open Chat Support assistant"
            >
              <View style={styles.supportIconPill}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={18}
                  color="#194D2B"
                />
              </View>
              <View style={styles.chatbotCopy}>
                <View style={styles.chatbotTitleRow}>
                  <Text style={styles.supportCardTitle}>Chat Support</Text>
                  <View style={styles.chatbotBadge}>
                    <Text style={styles.chatbotBadgeText}>Instant Help</Text>
                  </View>
                </View>
                <Text style={styles.chatbotDesc}>
                  Get quick answers on orders, delivery &amp; returns.
                </Text>
              </View>
              <View style={styles.trackRow}>
                <Text style={styles.supportCardLink}>Open Chat Support</Text>
                <Ionicons name="arrow-forward" size={12} color="#194D2B" />
              </View>
            </Pressable>
          </View>

          {/* =====================================================
              SEND US A MESSAGE (SAGE CARD)
          ===================================================== */}
          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>Send Us a Message</Text>
            <Text style={styles.sectionSubtitle}>
              Fill in the details below and we&apos;ll get back to you soon.
            </Text>

            <View style={styles.formRow}>
              <View style={styles.formCol}>
                <Text style={styles.fieldLabel}>
                  Full Name <Text style={styles.requiredMark}>*</Text>
                </Text>
                <TextInput
                  style={styles.input}
                  value={formData.name}
                  onChangeText={(value) => handleChange('name', value)}
                  placeholder="Enter your name"
                  placeholderTextColor="#9BA097"
                  autoCapitalize="words"
                />
              </View>

              <View style={styles.formCol}>
                <Text style={styles.fieldLabel}>
                  Email Address <Text style={styles.requiredMark}>*</Text>
                </Text>
                <TextInput
                  style={styles.input}
                  value={formData.email}
                  onChangeText={(value) => handleChange('email', value)}
                  placeholder="Enter your email"
                  placeholderTextColor="#9BA097"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={styles.formCol}>
                <Text style={styles.fieldLabel}>
                  Phone Number <Text style={styles.optionalMark}>(Optional)</Text>
                </Text>
                <TextInput
                  style={styles.input}
                  value={formData.phone}
                  onChangeText={(value) => handleChange('phone', value)}
                  placeholder="Enter your phone number"
                  placeholderTextColor="#9BA097"
                  keyboardType="phone-pad"
                />
              </View>

              <View style={styles.formCol}>
                <Text style={styles.fieldLabel}>
                  Enquiry Type <Text style={styles.requiredMark}>*</Text>
                </Text>
                <Pressable
                  style={styles.selectButton}
                  onPress={() => setTopicModalOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Select enquiry type"
                >
                  <Text
                    style={[
                      styles.selectText,
                      !formData.enquiryType && styles.selectPlaceholder,
                    ]}
                    numberOfLines={1}
                  >
                    {formData.enquiryType || 'Select a topic'}
                  </Text>
                  <Ionicons name="chevron-down" size={16} color="#5B655A" />
                </Pressable>
              </View>
            </View>

            <View style={styles.fieldFull}>
              <Text style={styles.fieldLabel}>
                Order ID <Text style={styles.optionalMark}>(Optional)</Text>
              </Text>
              <TextInput
                style={styles.input}
                value={formData.orderId}
                onChangeText={(value) => handleChange('orderId', value)}
                placeholder="Enter order ID (e.g. AUM12345)"
                placeholderTextColor="#9BA097"
                autoCapitalize="characters"
              />
            </View>

            <View style={styles.fieldFull}>
              <Text style={styles.fieldLabel}>
                Your Message <Text style={styles.requiredMark}>*</Text>
              </Text>
              <TextInput
                style={styles.textarea}
                value={formData.message}
                onChangeText={(value) => handleChange('message', value)}
                placeholder="Type your message here..."
                placeholderTextColor="#9BA097"
                multiline
                textAlignVertical="top"
              />
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.submitButton,
                pressed && styles.submitButtonPressed,
              ]}
              onPress={handleSubmit}
              accessibilityRole="button"
            >
              <Ionicons name="paper-plane-outline" size={15} color="#FFFFFF" />
              <Text style={styles.submitButtonText}>Send Message</Text>
            </Pressable>

            {submitted && (
              <View style={styles.successBox}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={16}
                  color="#194D2B"
                />
                <Text style={styles.successText}>
                  Opening your email app with your support enquiry details.
                </Text>
              </View>
            )}
          </View>

          {/* =====================================================
              FREQUENTLY ASKED QUESTIONS
          ===================================================== */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
            <Text style={styles.sectionSubtitle}>
              Find quick answers to common questions.
            </Text>

            <View style={styles.faqList}>
              {FAQ_ITEMS.map((item, index) => {
                const isOpen = openFaqIndex === index;
                return (
                  <View
                    key={item.question}
                    style={[styles.faqItem, isOpen && styles.faqItemOpen]}
                  >
                    <Pressable
                      style={styles.faqTrigger}
                      onPress={() => toggleFaq(index)}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: isOpen }}
                    >
                      <Text style={styles.faqQuestion}>{item.question}</Text>
                      <Ionicons
                        name={isOpen ? 'chevron-up' : 'chevron-down'}
                        size={17}
                        color="#5B655A"
                      />
                    </Pressable>

                    {isOpen && (
                      <View style={styles.faqAnswerWrap}>
                        <Text style={styles.faqAnswer}>{item.answer}</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>

          {/* =====================================================
              BOTTOM 3-COLUMN SUPPORT BAR
          ===================================================== */}
          <View style={styles.supportStrip}>
            <View style={[styles.stripCol, styles.stripColDivider]}>
              <View style={styles.stripTopRow}>
                <View style={styles.stripIconPill}>
                  <Ionicons name="headset-outline" size={16} color="#194D2B" />
                </View>
                <Text style={styles.stripTitle}>Customer{'\n'}Support</Text>
              </View>
              <Pressable
                onPress={() =>
                  openExternalUrl(
                    `mailto:${CONTACT_EMAIL}`,
                    'Email Unavailable',
                    CONTACT_EMAIL
                  )
                }
              >
                <Text
                  style={styles.stripText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}
                >
                  {CONTACT_EMAIL}
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  openExternalUrl(
                    `tel:${CONTACT_PHONE}`,
                    'Phone Unavailable',
                    CONTACT_PHONE_DISPLAY
                  )
                }
              >
                <Text style={styles.stripText}>{CONTACT_PHONE_DISPLAY}</Text>
              </Pressable>
            </View>

            <View style={[styles.stripCol, styles.stripColDivider]}>
              <View style={styles.stripTopRow}>
                <View style={styles.stripIconPill}>
                  <Ionicons name="time-outline" size={16} color="#194D2B" />
                </View>
                <Text style={styles.stripTitle}>Support{'\n'}Hours</Text>
              </View>
              <Text style={styles.stripText}>
                Mon – Sat{'\n'}9:00 AM – 7:00 PM{'\n'}(IST)
              </Text>
            </View>

            <View style={styles.stripCol}>
              <View style={styles.stripTopRow}>
                <View style={styles.stripIconPill}>
                  <Ionicons name="headset-outline" size={16} color="#194D2B" />
                </View>
                <Text style={styles.stripTitle}>We&apos;re Here{'\n'}to Help</Text>
              </View>
              <Text style={styles.stripText}>
                Our team is committed to providing a quick and helpful
                response.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* =====================================================
          ENQUIRY TOPIC MODAL PICKER
      ===================================================== */}
      <Modal
        visible={topicModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTopicModalOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setTopicModalOpen(false)}
        >
          <Pressable
            style={styles.modalCard}
            onPress={(event) => event.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Enquiry Type</Text>
              <Pressable
                onPress={() => setTopicModalOpen(false)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close topic picker"
              >
                <Ionicons name="close" size={20} color="#1B2A1E" />
              </Pressable>
            </View>

            {ENQUIRY_TOPICS.map((topic) => {
              const selected = formData.enquiryType === topic;
              return (
                <Pressable
                  key={topic}
                  style={[
                    styles.topicOption,
                    selected && styles.topicOptionSelected,
                  ]}
                  onPress={() => {
                    handleChange('enquiryType', topic);
                    setTopicModalOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.topicOptionText,
                      selected && styles.topicOptionTextSelected,
                    ]}
                  >
                    {topic}
                  </Text>
                  {selected && (
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={18}
                      color="#194D2B"
                    />
                  )}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      <FAQChatbot ref={chatbotRef} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FBF9F4',
  },

  flexOne: {
    flex: 1,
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

  scrollContent: {
    paddingBottom: 26,
  },

  /* HERO */
  heroBanner: {
    position: 'relative',
    minHeight: 204,
    backgroundColor: '#F6F2E9',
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
    paddingVertical: 18,
    maxWidth: '58%',
    zIndex: 2,
  },

  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },

  eyebrowText: {
    fontFamily: 'InterSemiBold',
    fontSize: 9.5,
    letterSpacing: 1.5,
    color: '#4B5B4A',
  },

  eyebrowLine: {
    width: 40,
    height: 1,
    backgroundColor: '#98A890',
  },

  heroTitle: {
    fontFamily: 'PlayfairSemiBold',
    fontSize: 25,
    lineHeight: 29,
    color: '#1B2A1E',
    marginBottom: 8,
  },

  heroTitleCompact: {
    fontSize: 22,
    lineHeight: 26,
  },

  heroBody: {
    fontFamily: 'InterRegular',
    fontSize: 11.4,
    lineHeight: 16.5,
    color: '#465146',
  },

  /* SECTIONS */
  sectionBlock: {
    marginTop: 20,
    marginHorizontal: 16,
  },

  sectionTitle: {
    fontFamily: 'PlayfairSemiBold',
    fontSize: 21,
    lineHeight: 25,
    color: '#194D2B',
    marginBottom: 2,
  },

  sectionSubtitle: {
    fontFamily: 'InterRegular',
    fontSize: 11.8,
    lineHeight: 17,
    color: '#4B564B',
    marginBottom: 12,
  },

  /* 2x2 SUPPORT CARDS */
  touchGridRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },

  supportCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E0D3',
    backgroundColor: '#FCFBF7',
  },

  cardPressed: {
    opacity: 0.85,
  },

  supportIconPill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E7EED9',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },

  supportCardCopy: {
    flex: 1,
  },

  supportCardTitle: {
    fontFamily: 'InterSemiBold',
    fontSize: 12.2,
    color: '#1B2A1E',
    marginBottom: 3,
  },

  supportCardDesc: {
    fontFamily: 'InterRegular',
    fontSize: 10.5,
    lineHeight: 14.5,
    color: '#4E584D',
    marginBottom: 5,
  },

  supportCardLink: {
    fontFamily: 'InterSemiBold',
    fontSize: 10.8,
    color: '#194D2B',
  },

  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  chatbotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E0D3',
    backgroundColor: '#FCFBF7',
  },

  chatbotCopy: {
    flex: 1,
  },

  chatbotTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },

  chatbotBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#E7EED9',
  },

  chatbotBadgeText: {
    fontFamily: 'InterSemiBold',
    fontSize: 9.5,
    color: '#194D2B',
  },

  chatbotDesc: {
    fontFamily: 'InterRegular',
    fontSize: 10.5,
    lineHeight: 14.5,
    color: '#4E584D',
  },

  /* FORM CARD */
  formCard: {
    marginTop: 12,
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E6D5',
    backgroundColor: '#EEF1E4',
  },

  formRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },

  formCol: {
    flex: 1,
  },

  fieldFull: {
    marginBottom: 10,
  },

  fieldLabel: {
    fontFamily: 'InterSemiBold',
    fontSize: 10.8,
    color: '#1B2A1E',
    marginBottom: 5,
  },

  requiredMark: {
    color: '#B84237',
  },

  optionalMark: {
    fontFamily: 'InterRegular',
    fontSize: 10,
    color: '#677064',
  },

  input: {
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DCE1D2',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    fontFamily: 'InterRegular',
    fontSize: 11.8,
    color: '#1B2A1E',
  },

  selectButton: {
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DCE1D2',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },

  selectText: {
    flex: 1,
    fontFamily: 'InterRegular',
    fontSize: 11.8,
    color: '#1B2A1E',
  },

  selectPlaceholder: {
    color: '#737B70',
  },

  textarea: {
    minHeight: 82,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DCE1D2',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontFamily: 'InterRegular',
    fontSize: 11.8,
    color: '#1B2A1E',
  },

  submitButton: {
    marginTop: 4,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#194D2B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  submitButtonPressed: {
    backgroundColor: '#133C21',
  },

  submitButtonText: {
    fontFamily: 'InterSemiBold',
    fontSize: 12.8,
    color: '#FFFFFF',
  },

  successBox: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#E1ECD8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  successText: {
    flex: 1,
    fontFamily: 'InterMedium',
    fontSize: 11.2,
    color: '#194D2B',
  },

  /* FAQ ACCORDION */
  faqList: {
    gap: 8,
  },

  faqItem: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E0D3',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },

  faqItemOpen: {
    borderColor: '#C5CFB9',
  },

  faqTrigger: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },

  faqQuestion: {
    flex: 1,
    fontFamily: 'InterSemiBold',
    fontSize: 12.4,
    color: '#1B2A1E',
  },

  faqAnswerWrap: {
    paddingHorizontal: 14,
    paddingBottom: 12,
  },

  faqAnswer: {
    fontFamily: 'InterRegular',
    fontSize: 11.8,
    lineHeight: 17,
    color: '#465045',
  },

  /* BOTTOM SUPPORT STRIP */
  supportStrip: {
    marginTop: 22,
    marginHorizontal: 16,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E1E6D5',
    backgroundColor: '#EEF1E4',
    flexDirection: 'row',
    alignItems: 'stretch',
  },

  stripCol: {
    flex: 1,
    paddingHorizontal: 6,
  },

  stripColDivider: {
    borderRightWidth: 1,
    borderRightColor: '#D6DEC8',
  },

  stripTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 6,
  },

  stripIconPill: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E1EAD0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  stripTitle: {
    flex: 1,
    fontFamily: 'InterSemiBold',
    fontSize: 11,
    lineHeight: 13.5,
    color: '#1B2A1E',
  },

  stripText: {
    fontFamily: 'InterRegular',
    fontSize: 9.8,
    lineHeight: 14,
    color: '#465045',
  },

  /* TOPIC PICKER MODAL */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 34, 23, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },

  modalCard: {
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E6D9',
  },

  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },

  modalTitle: {
    fontFamily: 'InterSemiBold',
    fontSize: 15,
    color: '#1B2A1E',
  },

  topicOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 9,
    marginBottom: 4,
  },

  topicOptionSelected: {
    backgroundColor: '#EEF2E4',
  },

  topicOptionText: {
    fontFamily: 'InterMedium',
    fontSize: 13.5,
    color: '#1B2A1E',
  },

  topicOptionTextSelected: {
    fontFamily: 'InterSemiBold',
    color: '#194D2B',
  },
});
