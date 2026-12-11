
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend
} from "firebase/ai";

const firebaseConfig = {
  apiKey: "AIzaSyDCs1IKYdjMLPbOTwdKWX58BuGs0GDnBCI",
  authDomain: "spendwise-ai-931d9.firebaseapp.com",
  projectId: "spendwise-ai-931d9",
  storageBucket: "spendwise-ai-931d9.firebasestorage.app",
  messagingSenderId: "477762834097",
  appId: "1:477762834097:web:759b23da3610b8d2f31c90"
};

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

// Firebase AI Logic - Gemini Developer API
export const ai = getAI(app, {
  backend: new GoogleAIBackend()
});

// Gemini model
export const geminiModel = getGenerativeModel(ai, {
  model: "gemini-3.8-flash"
});

export default app;
