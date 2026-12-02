import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { collection, doc, setDoc, getDocs } from 'firebase/firestore';
import { db } from '../config/firebaseConfig';

// Uygulama açıkken de bildirimlerin üstte görünmesini sağlar
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// 1. Cihaz token'ını alır ve Firestore'a kaydeder
export async function registerForPushNotificationsAsync(username = 'uye') {
  try {
    if (!Device.isDevice) {
      return null;
    }

    // 1. ÖNCE izin durumunu kontrol et ve iste
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      alert('Bildirim izni verilmedi. Duyuruları kaçırmamak için ayarlardan izin verin.');
      return null;
    }

    // 2. SONRA Android bildirim kanalını oluştur
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Dernek Duyuruları',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#2E7D32',
      });
    }

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenData.data;

    await setDoc(doc(db, 'push_tokens', token), {
      token,
      username,
      updatedAt: new Date().toISOString(),
    });

    return token;
  } catch (error) {
    alert('Bildirim kayıt hatası: ' + error.message);
    return null;
  }
}

// 2. Kayıtlı tüm cihazlara toplu bildirim gönderir
export async function sendPushNotificationToAll(title, body) {
  try {
    const querySnapshot = await getDocs(collection(db, 'push_tokens'));
    const tokens = [];

    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      if (data.token) {
        tokens.push(data.token);
      }
    });

    if (tokens.length === 0) return;

   const messages = tokens.map((pushToken) => ({
  to: pushToken,
  sound: 'default',
  channelId: 'default',
  title: `📢 ${title}`,
  body: body,
  data: { type: 'announcement' },
}));

    // Expo Push API'ye 100'lü gruplar halinde gönder
    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100);
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(chunk),
      });
    }
  } catch (error) {
    console.error('Bildirim gönderme hatası:', error);
  }
}