// Firebase client configuration for Desert Survival 3D (Web version)
// Shares the same Firestore database as the Android app so Web & Android friends can join the same 6-char room.
// Note: These are public Firebase client identifiers protected by firestore.rules + Google Sign-In.
// For production hosting on your own domain, add that domain under Firebase Console -> Authentication -> Authorized domains.
window.DESERT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyDTR94KAiZ9ftgv0-yEs1cpd3zDLkHKCs4",
  authDomain: "gen-lang-client-0060787388.firebaseapp.com",
  projectId: "gen-lang-client-0060787388",
  storageBucket: "gen-lang-client-0060787388.firebasestorage.app",
  messagingSenderId: "687149314552",
  // Named Firestore database used by Desert Survival 3D Android & Web:
  databaseId: "ai-studio-android-3d-a13e6648-e29a-42eb-825b-d8e5643e8ad3"
};
