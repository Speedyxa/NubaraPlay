// ✅ CONFIGURACIÓN FIREBASE - NubaraPlay
// Funciona con CDN (sin bundler)

const firebaseConfig = {
  apiKey: "AIzaSyAEw7jfxJxbF3r5YvftUD6yJwpyEMmg9tQ",
  authDomain: "nubaraplay.firebaseapp.com",
  projectId: "nubaraplay",
  storageBucket: "nubaraplay.firebasestorage.app",
  messagingSenderId: "873822057409",
  appId: "1:873822057409:web:f854a974f457eedd0c7540"
};

// ✅ Inicializar Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

// ✅ Inicializar Firestore
const db = firebase.firestore();

// ✅ Función para verificar login de admin
function verificarAdmin() {
  const admin = localStorage.getItem('nubaraPlayAdmin');
  if (!admin || admin === 'null' || admin === 'false') {
    window.location.href = 'login.html';
    return false;
  }
  return true;
}

// ✅ Función para cerrar sesión
function cerrarSesionAdmin() {
  localStorage.removeItem('nubaraPlayAdmin');
  window.location.href = 'login.html';
}

console.log('✅ Firebase y Firestore inicializados correctamente');
