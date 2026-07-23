
import firebase from "firebase/compat/app";
import "firebase/compat/auth";
import "firebase/compat/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCUxDS80Kk_6UCPOY3oEMhFGC1CyeTm7Zs",
  authDomain: "toanhoc-6787f.firebaseapp.com",
  projectId: "toanhoc-6787f",
  storageBucket: "toanhoc-6787f.firebaseapp.com",
  messagingSenderId: "774678918650",
  appId: "1:774678918650:web:e7cfe65790e0fb24292043"
};

// Khởi tạo Firebase bằng v9 compat để giữ nguyên logic namespace
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

export const auth = firebase.auth();
export const db = firebase.firestore();
export { firebase };
