import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBVhyJcWhUCvCrxemfisMy2mZDoAOQzpL0",
  authDomain: "findik-gonulluleri.firebaseapp.com",
  projectId: "findik-gonulluleri",
  storageBucket: "findik-gonulluleri.firebasestorage.app",
  messagingSenderId: "828373268636",
  appId: "1:828373268636:web:6163527d45e7c49b875559"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);