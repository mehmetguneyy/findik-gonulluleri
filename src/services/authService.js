import { doc, getDoc } from 'firebase/firestore';
import { db } from '../config/firebaseConfig';

export const loginUser = async (username, password) => {
  try {
    const docRef = doc(db, 'app_config', 'credentials');
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      return { success: false, message: 'Sistem giriş ayarları bulunamadı.' };
    }

    const data = docSnap.data();
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    if (cleanUser === data.admin_user && cleanPass === data.admin_pass) {
      return { success: true, role: 'admin' };
    }

    if (cleanUser === data.member_user && cleanPass === data.member_pass) {
      return { success: true, role: 'member' };
    }

    return { success: false, message: 'Kullanıcı adı veya şifre hatalı!' };
  } catch (error) {
    return { success: false, message: 'Bağlantı hatası: ' + error.message };
  }
};