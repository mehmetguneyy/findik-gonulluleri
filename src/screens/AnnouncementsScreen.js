import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  Dimensions,
  Animated,
  PanResponder,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import {
  subscribeToAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
} from '../services/announcementService';
import { COLORS } from '../theme/colors';
import { sendPushNotificationToAll } from '../services/notificationService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Yeniden Kullanılabilir: Aşağı Kaydırarak Kapatılabilen Modern Modal Kapsayıcısı
function SwipeableModal({ visible, onClose, children }) {
  const translateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;

  useEffect(() => {
    if (visible) {
      translateY.setValue(SCREEN_HEIGHT);
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 4,
        speed: 14,
      }).start();
    }
  }, [visible]);

  const closeWithAnimation = () => {
    Animated.timing(translateY, {
      toValue: SCREEN_HEIGHT,
      duration: 220,
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => gestureState.dy > 8,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 120 || gestureState.vy > 0.8) {
          closeWithAnimation();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 6,
          }).start();
        }
      },
    })
  ).current;

  const backdropOpacity = translateY.interpolate({
    inputRange: [0, SCREEN_HEIGHT * 0.6],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  return (
    <Modal
      visible={visible}
      animationType="none"
      transparent
      onRequestClose={closeWithAnimation}
    >
      <Animated.View style={[styles.swipeBackdrop, { opacity: backdropOpacity }]}>
        <Animated.View
          style={[
            styles.swipeContainer,
            { transform: [{ translateY }] },
          ]}
        >
          <View {...panResponder.panHandlers} style={styles.dragHandleArea}>
            <View style={styles.dragHandleBar} />
          </View>
          {children}
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

export default function AnnouncementsScreen({ role }) {
  const [announcements, setAnnouncements] = useState([]);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selectedImages, setSelectedImages] = useState([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const unsub = subscribeToAnnouncements((list) => {
      setAnnouncements(list);
    });
    return () => unsub();
  }, []);

  const pickMultipleImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      allowsEditing: false,
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets) {
      const newImgs = result.assets.map(
        (asset) => `data:image/jpeg;base64,${asset.base64}`
      );
      setSelectedImages((prev) => [...prev, ...newImgs]);
    }
  };

  const removeImageAt = (index) => {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setModalVisible(false);
    setTitle('');
    setContent('');
    setSelectedImages([]);
  };

  const handlePublish = async () => {
  if (!title.trim() || !content.trim()) {
    Alert.alert('Eksik Bilgi', 'Lütfen duyuru başlığı ve açıklamasını yazın.');
    return;
  }

  setUploading(true);
  try {
    await createAnnouncement(title, content, selectedImages);
    await sendPushNotificationToAll(title, content);
    resetForm();
  } catch (error) {
    Alert.alert('Hata', error.message);
  } finally {
    setUploading(false);
  }
};

  const handleDelete = (id) => {
    Alert.alert('Duyuruyu Sil', 'Bu duyuruyu silmek istediğinize emin misiniz?', [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          deleteAnnouncement(id);
          if (selectedAnnouncement?.id === id) setSelectedAnnouncement(null);
        },
      },
    ]);
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'Az önce';
    return timestamp.toDate().toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  const getImagesList = (item) => {
    if (item.image_urls && item.image_urls.length > 0) return item.image_urls;
    if (item.image_url) return [item.image_url];
    return [];
  };

  const renderItem = ({ item }) => {
    const images = getImagesList(item);

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.card}
        onPress={() => setSelectedAnnouncement(item)}
      >
        {images.length > 0 && (
          <View>
            <Image
              source={{ uri: images[0] }}
              style={styles.cardImage}
              resizeMode="contain"
            />
            {images.length > 1 && (
              <View style={styles.photoCountBadge}>
                <Ionicons name="images" size={14} color="#fff" />
                <Text style={styles.photoCountText}>+{images.length - 1} Fotoğraf</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.cardBody}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{item.title}</Text>
            {role === 'admin' && (
              <TouchableOpacity
                onPress={() => handleDelete(item.id)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="trash-outline" size={20} color={COLORS.expense} />
              </TouchableOpacity>
            )}
          </View>
          <Text style={styles.cardDate}>{formatDate(item.created_at)}</Text>

          <Text style={styles.cardContent} numberOfLines={3}>
            {item.content}
          </Text>

          <View style={styles.readMoreRow}>
            <Text style={styles.readMoreText}>Detayları Oku</Text>
            <Ionicons name="chevron-forward" size={15} color={COLORS.primary} />
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Üst Başlık ve Sol Üstte Dernek Logosu */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerLogoBox}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.headerLogo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.headerTitle}>Duyurular & Etkinlikler</Text>
        </View>

        {role === 'admin' && (
          <TouchableOpacity
            style={styles.newBtn}
            onPress={() => setModalVisible(true)}
          >
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={styles.newBtnText}>Ekle</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={announcements}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>Henüz yayınlanmış bir duyuru yok.</Text>
        }
      />

      {/* 1. DUYURU DETAY OKUMA MODALI */}
      <SwipeableModal
        visible={!!selectedAnnouncement}
        onClose={() => setSelectedAnnouncement(null)}
      >
        {selectedAnnouncement && (
          <View style={{ flex: 1 }}>
            <View style={styles.detailHeader}>
              <TouchableOpacity
                style={styles.closeDetailBtn}
                onPress={() => setSelectedAnnouncement(null)}
              >
                <Ionicons name="arrow-back" size={24} color={COLORS.primary} />
                <Text style={styles.closeDetailText}>Geri Dön</Text>
              </TouchableOpacity>

              {role === 'admin' && (
                <TouchableOpacity
                  onPress={() => handleDelete(selectedAnnouncement.id)}
                >
                  <Ionicons name="trash-outline" size={22} color={COLORS.expense} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView contentContainerStyle={styles.detailScroll}>
              <Text style={styles.detailTitle}>{selectedAnnouncement.title}</Text>
              <Text style={styles.detailDate}>
                {formatDate(selectedAnnouncement.created_at)}
              </Text>

              {getImagesList(selectedAnnouncement).map((imgUrl, idx) => (
                <Image
                  key={idx}
                  source={{ uri: imgUrl }}
                  style={styles.detailFullImage}
                  resizeMode="contain"
                />
              ))}

              <Text style={styles.detailBodyText}>
                {selectedAnnouncement.content}
              </Text>
            </ScrollView>
          </View>
        )}
      </SwipeableModal>

      {/* 2. YÖNETİCİ YENİ DUYURU EKLEME MODALI */}
      <SwipeableModal visible={modalVisible} onClose={resetForm}>
        <View style={{ flex: 1 }}>
          <View style={styles.createTopBar}>
            <TouchableOpacity onPress={resetForm}>
              <Text style={styles.cancelText}>Vazgeç</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Yeni Duyuru</Text>
            <View style={{ width: 50 }} />
          </View>

          <ScrollView contentContainerStyle={{ padding: 20 }}>
            <Text style={styles.inputLabel}>Duyuru Başlığı</Text>
            <TextInput
              style={styles.input}
              placeholder="Başlık yazın..."
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.inputLabel}>Duyuru Açıklaması</Text>
            <TextInput
              style={[styles.input, { height: 130, textAlignVertical: 'top' }]}
              placeholder="Duyuru detaylarını uzun paragraf halinde yazabilirsiniz..."
              multiline
              value={content}
              onChangeText={setContent}
            />

            <TouchableOpacity style={styles.imagePickerBtn} onPress={pickMultipleImages}>
              <Ionicons name="images-outline" size={22} color={COLORS.primary} />
              <Text style={styles.imagePickerText}>
                Galeriden Görsel Seç (Çoklu Seçim)
              </Text>
            </TouchableOpacity>

            {selectedImages.length > 0 && (
              <View style={styles.previewSection}>
                <Text style={styles.previewHint}>
                  Seçilen Görseller ({selectedImages.length} adet):
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {selectedImages.map((uri, index) => (
                    <View key={index} style={styles.previewWrapper}>
                      <Image
                        source={{ uri }}
                        style={styles.previewThumb}
                        resizeMode="contain"
                      />
                      <TouchableOpacity
                        style={styles.removeThumbBtn}
                        onPress={() => removeImageAt(index)}
                      >
                        <Ionicons name="close-circle" size={22} color={COLORS.expense} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}

            <TouchableOpacity
              style={[styles.publishBtn, uploading && { opacity: 0.7 }]}
              onPress={handlePublish}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.publishBtnText}>Duyuruyu Yayınla</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </SwipeableModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, paddingHorizontal: 18, paddingTop: 50 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  headerLogoBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  headerLogo: { width: 36, height: 36 },
  headerTitle: { fontSize: 19, fontWeight: '700', color: COLORS.primary },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  newBtnText: { color: '#fff', fontWeight: '700', marginLeft: 4, fontSize: 13 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardImage: {
    width: '100%',
    height: 210,
    backgroundColor: '#F1F5F9',
  },
  photoCountBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.7)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  photoCountText: { color: '#fff', fontSize: 12, fontWeight: '600', marginLeft: 5 },
  cardBody: { padding: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text, flex: 1, marginRight: 8 },
  cardDate: { fontSize: 12, color: COLORS.textLight, marginTop: 4, marginBottom: 8 },
  cardContent: { fontSize: 14, color: COLORS.text, lineHeight: 20 },
  readMoreRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  readMoreText: { fontSize: 13, fontWeight: '700', color: COLORS.primary, marginRight: 2 },
  emptyText: { textAlign: 'center', color: COLORS.textLight, marginTop: 40 },

  swipeBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    paddingTop: 32,
  },
  swipeContainer: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  dragHandleArea: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: COLORS.white,
  },
  dragHandleBar: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },

  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  closeDetailBtn: { flexDirection: 'row', alignItems: 'center' },
  closeDetailText: { fontSize: 16, fontWeight: '600', color: COLORS.primary, marginLeft: 6 },
  detailScroll: { padding: 20, paddingBottom: 40 },
  detailTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text, lineHeight: 28 },
  detailDate: { fontSize: 13, color: COLORS.textLight, marginTop: 6, marginBottom: 18 },
  detailFullImage: {
    width: SCREEN_WIDTH - 40,
    height: 280,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    marginBottom: 14,
  },
  detailBodyText: { fontSize: 16, color: COLORS.text, lineHeight: 25, marginTop: 6 },

  createTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.primary },
  cancelText: { color: COLORS.textLight, fontWeight: '600', fontSize: 15 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    marginBottom: 16,
  },
  imagePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    backgroundColor: '#F4F7F5',
  },
  imagePickerText: { color: COLORS.primary, fontWeight: '700', marginLeft: 8, fontSize: 14 },
  previewSection: { marginBottom: 18 },
  previewHint: { fontSize: 12, color: COLORS.textLight, marginBottom: 10 },
  previewWrapper: { marginRight: 12, position: 'relative' },
  previewThumb: {
    width: 120,
    height: 120,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  removeThumbBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#fff',
    borderRadius: 12,
  },
  publishBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  publishBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 16 },
});