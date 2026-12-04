// 🔧 CONFIG FIREBASE - NubaraPlay (con caché para no agotar límites)

const firebaseConfig = {
  apiKey: "AIzaSyAEw7jfxJxbF3r5YvftUD6yJwpyEMmg9tQ",
  authDomain: "nubaraplay.firebaseapp.com",
  projectId: "nubaraplay",
  storageBucket: "nubaraplay.firebasestorage.app",
  messagingSenderId: "873822057409",
  appId: "1:873822057409:web:f854a974f457eedd0c7540"
};

if (typeof firebase !== 'undefined') {
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  var db = firebase.firestore();
  window.db = db;
  console.log('✅ Firebase + Firestore listos');
} else {
  console.error('❌ Firebase SDK NO cargó');
}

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

// 💾 CACHÉ: lee de Firebase solo 1 vez cada 30 min
const CACHE_KEY = 'nubaraCache_';
const CACHE_TTL = 30 * 60 * 1000;

function guardarCache(nombre, datos) {
  try {
    localStorage.setItem(CACHE_KEY + nombre, JSON.stringify({ datos, fecha: Date.now() }));
  } catch (e) { console.warn('Cache lleno'); }
}

function leerCache(nombre) {
  try {
    const item = localStorage.getItem(CACHE_KEY + nombre);
    if (!item) return null;
    const p = JSON.parse(item);
    if (Date.now() - p.fecha > CACHE_TTL) return null;
    return p.datos;
  } catch (e) { return null; }
}

function cargarColeccion(nombre, callback) {
  const cache = leerCache(nombre);
  if (cache) {
    console.log(`💾 ${nombre}: caché (0 reads)`);
    callback(cache);
    return;
  }
  console.log(`🌐 ${nombre}: leyendo Firebase`);
  db.collection(nombre).get().then(snap => {
    const datos = [];
    snap.forEach(doc => datos.push({ id: doc.id, ...doc.data() }));
    guardarCache(nombre, datos);
    callback(datos);
  }).catch(err => {
    console.error(`❌ ${nombre}:`, err.message);
    callback(cache || []);
  });
}

function invalidarCache(nombre) {
  localStorage.removeItem(CACHE_KEY + nombre);
}
