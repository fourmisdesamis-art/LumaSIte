// Import Firebase via CDN ES Modules
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    updateProfile,
    sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ⚠️ Remplace ces valeurs par celles de ta console Firebase
const firebaseConfig = {
    apiKey: "AIzaSyBSCqSsBTXk9Q8sBX88NgrdDHUAHT0Cq6I",
    authDomain: "lumalia.firebaseapp.com",
    projectId: "lumalia",
    storageBucket: "lumalia.firebasestorage.app",
    messagingSenderId: "189011821397",
    appId: "G-4G4KMZCWFH"
};

// Initialisation
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Exports réutilisables
export {
    auth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    updateProfile,
    sendPasswordResetEmail
};
