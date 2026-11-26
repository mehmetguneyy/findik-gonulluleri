import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  deleteDoc,
  doc
} from 'firebase/firestore';
import { db } from '../config/firebaseConfig';

const CLOUD_NAME = 'd59mfaoe'; // Kendi Cloudinary Cloud Name bilgin
const UPLOAD_PRESET = 'findik_preset';

// Duyuruları canlı (en yeniden eskiye) dinler
export const subscribeToAnnouncements = (onUpdate) => {
  const q = query(collection(db, 'announcements'), orderBy('created_at', 'desc'));
  return onSnapshot(q, (snapshot) => {
    const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    onUpdate(list);
  });
};

// Tek bir Base64 görseli Cloudinary'ye yükler ve URL döner
export const uploadImageToCloudinary = async (base64Image) => {
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        file: base64Image,
        upload_preset: UPLOAD_PRESET,
      }),
    }
  );

  const data = await response.json();
  if (!data.secure_url) {
    throw new Error('Görsel yüklenemedi: ' + (data.error?.message || 'Bilinmeyen hata'));
  }
  return data.secure_url;
};

// Birden fazla görseli paralel yükler ve duyuruyu kaydeder
export const createAnnouncement = async (title, content, base64Images = []) => {
  let imageUrls = [];

  if (base64Images && base64Images.length > 0) {
    const uploadPromises = base64Images.map((img) => uploadImageToCloudinary(img));
    imageUrls = await Promise.all(uploadPromises);
  }

  await addDoc(collection(db, 'announcements'), {
    title: title.trim(),
    content: content.trim(),
    image_urls: imageUrls, // Çoklu görsel dizisi
    image_url: imageUrls.length > 0 ? imageUrls[0] : null, // Eski kayıtlarla tam uyum için
    created_at: serverTimestamp(),
  });
};

// Yönetici için duyuru silme
export const deleteAnnouncement = async (id) => {
  await deleteDoc(doc(db, 'announcements', id));
};