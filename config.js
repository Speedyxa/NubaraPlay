// =====================================================
// 🔧 CONFIG FIREBASE - NubaraPlay (versión CDN)
// =====================================================

const firebaseConfig = {
  apiKey: "AIzaSyAEw7jfxJxbF3r5YvftUD6yJwpyEMmg9tQ",
  authDomain: "nubaraplay.firebaseapp.com",
  projectId: "nubaraplay",
  storageBucket: "nubaraplay.firebasestorage.app",
  messagingSenderId: "873822057409",
  appId: "1:873822057409:web:f854a974f457eedd0c7540"
};

// Inicializar Firebase (evitar doble init)
if (typeof firebase !== 'undefined') {
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }

  // ✅ Usar var + window para que sea 100% global
  var db = firebase.firestore();
  window.db = db;
  window.firebaseDB = db;

  console.log('✅ Firebase + Firestore listos');
} else {
  console.error('❌ Firebase SDK NO cargó. Revisa conexión a internet.');
}

// Verificar sesión admin
function verificarAdmin() {
  const admin = localStorage.getItem('nubaraPlayAdmin');
  if (!admin || admin === 'null' || admin === 'false') {
    window.location.href = 'login.html';
    return false;
  }
  return true;
}

function cerrarSesionAdmin() {
  localStorage.removeItem('nubaraPlayAdmin');
  window.location.href = 'login.html';
}
