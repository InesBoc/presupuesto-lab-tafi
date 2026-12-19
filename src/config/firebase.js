import { initializeApp } from 'firebase/app';
import { initializeFirestore } from 'firebase/firestore';
const firebaseConfig = {
  apiKey: "AIzaSyAWYQqyVQ83wp4XItx6r39oyOH1J8fzN0o",
  authDomain: "presupuesto-labtafi.firebaseapp.com",
  projectId: "presupuesto-labtafi",
  storageBucket: "presupuesto-labtafi.firebasestorage.app",
  messagingSenderId: "507040522519",
  appId: "1:507040522519:web:b32d331dad68b5dbef9752"
};

const app = initializeApp(firebaseConfig);

export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
});