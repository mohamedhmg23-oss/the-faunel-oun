import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDJgoGI1Z86wuhJGEYcL6oK6QJo-VyJhd8",
  authDomain: "gooda-gym.firebaseapp.com",
  projectId: "gooda-gym",
  storageBucket: "gooda-gym.firebasestorage.app",
  messagingSenderId: "676688051806",
  appId: "1:676688051806:web:b749fa47750ed368e13ecf",
  measurementId: "G-YKXMMG0HV4"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);