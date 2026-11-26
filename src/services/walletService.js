import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  deleteDoc,
  doc,
} from 'firebase/firestore';
import { db } from '../config/firebaseConfig';

// Kasa hareketlerini canlı dinler ve toplam bakiyeyi hesaplar
export const subscribeToTransactions = (onUpdate) => {
  const q = query(collection(db, 'transactions'), orderBy('created_at', 'desc'));
  return onSnapshot(q, (snapshot) => {
    let balance = 0;
    const list = snapshot.docs.map((d) => {
      const data = d.data();
      const amount = Number(data.amount) || 0;
      if (data.type === 'income') {
        balance += amount;
      } else {
        balance -= amount;
      }
      return { id: d.id, ...data, amount };
    });
    onUpdate(list, balance);
  });
};

// Yeni gelir veya gider ekler
export const addTransaction = async (type, amount, description) => {
  await addDoc(collection(db, 'transactions'), {
    type,
    amount: Number(amount),
    description: description.trim(),
    created_at: serverTimestamp(),
  });
};

// Kasa hareketini siler
export const deleteTransaction = async (id) => {
  await deleteDoc(doc(db, 'transactions', id));
};