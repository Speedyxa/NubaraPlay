/**
 * NubaraPlay Core - Funciones compartidas estilo Emby
 * ✅ CORREGIDO: No inicializa Firebase si ya existe
 */
const NubaraCore = {
    firebaseConfig: {
        apiKey: "AIzaSyAEw7jfxJxbF3r5YvftUD6yJwpyEMmg9tQ",
        authDomain: "nubaraplay.firebaseapp.com",
        projectId: "nubaraplay",
        storageBucket: "nubaraplay.firebasestorage.app",
        messagingSenderId: "873822057409",
        appId: "1:873822057409:web:f854a974f457eedd0c7540"
    },
    db: null,
    currentUser: null,

    init() {
        // ✅ Solo inicializa si Firebase NO existe aún
        if (typeof firebase !== 'undefined') {
            if (!firebase.apps.length) {
                firebase.initializeApp(this.firebaseConfig);
            }
            // ✅ Usa la instancia existente (no crea conflicto)
            this.db = firebase.firestore();
        } else {
            console.warn('⚠️ Firebase no está disponible. Carga firebase-app-compat.js primero.');
        }
        this.loadUser();
        console.log('✅ NubaraCore inicializado');
    },

    loadUser() {
        const user = localStorage.getItem('nubaraPlayUser');
        if (user) this.currentUser = JSON.parse(user);
    },

    getUserId() {
        return this.currentUser?.codigo || this.currentUser?.nombre || 'anonimo';
    },

    // ⏯️ CONTINUAR VIENDO
    async guardarProgreso(contenidoId, tipo, timestamp, duracion, nombre, poster) {
        try {
            const userId = this.getUserId();
            const progreso = {
                contenidoId, tipo,
                nombre: nombre || 'Sin nombre',
                poster: poster || '',
                timestamp: Math.floor(timestamp),
                duracion: Math.floor(duracion),
                porcentaje: duracion > 0 ? Math.min(99, Math.floor((timestamp / duracion) * 100)) : 0,
                userId,
                fecha: new Date(),
                dispositivo: /Mobi|Android/i.test(navigator.userAgent) ? 'Móvil' : 'Escritorio'
            };
            await this.db.collection('progreso').doc(userId).collection('items').doc(contenidoId).set(progreso, { merge: true });
        } catch (e) { console.error('❌ Error guardando progreso:', e); }
    },

    async obtenerContinuarViendo() {
        try {
            const userId = this.getUserId();
            const snapshot = await this.db.collection('progreso').doc(userId).collection('items').orderBy('fecha', 'desc').limit(20).get();
            const items = [];
            snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
            return items.filter(item => item.porcentaje < 95 && item.porcentaje > 5);
        } catch (e) { return []; }
    },

    // ❤️ MI LISTA
    async toggleMiLista(contenidoId, tipo, nombre, poster) {
        try {
            const userId = this.getUserId();
            const ref = this.db.collection('miLista').doc(userId).collection('items').doc(contenidoId);
            const doc = await ref.get();
            if (doc.exists) {
                await ref.delete();
                return false;
            } else {
                await ref.set({ contenidoId, tipo, nombre, poster: poster || '', userId, fecha: new Date() });
                return true;
            }
        } catch (e) { return null; }
    },

    async obtenerMiLista() {
        try {
            const userId = this.getUserId();
            const snapshot = await this.db.collection('miLista').doc(userId).collection('items').orderBy('fecha', 'desc').get();
            const items = [];
            snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
            return items;
        } catch (e) { return []; }
    },

    async estaEnMiLista(contenidoId) {
        try {
            const userId = this.getUserId();
            const doc = await this.db.collection('miLista').doc(userId).collection('items').doc(contenidoId).get();
            return doc.exists;
        } catch (e) { return false; }
    },

    // 🔍 BÚSQUEDA GLOBAL
    async buscarGlobal(query) {
        if (!query || query.length < 2) return { canales: [], peliculas: [], series: [] };
        const q = query.toLowerCase();
        const resultados = { canales: [], peliculas: [], series: [] };
        try {
            const [canalesSnap, pelisSnap, seriesSnap] = await Promise.all([
                this.db.collection('canales').get(),
                this.db.collection('peliculas').get(),
                this.db.collection('series').get()
            ]);
            canalesSnap.forEach(doc => { const d = doc.data(); if ((d.nombre||'').toLowerCase().includes(q) || (d.categoria||'').toLowerCase().includes(q)) resultados.canales.push({ id: doc.id, ...d }); });
            pelisSnap.forEach(doc => { const d = doc.data(); const n = (d.titulo||d.nombre||'').toLowerCase(); if (n.includes(q) || (d.genero||'').toLowerCase().includes(q)) resultados.peliculas.push({ id: doc.id, ...d }); });
            seriesSnap.forEach(doc => { const d = doc.data(); if ((d.nombre||'').toLowerCase().includes(q) || (d.genero||'').toLowerCase().includes(q)) resultados.series.push({ id: doc.id, ...d }); });
            return resultados;
        } catch (e) { return resultados; }
    },

    // 🏷️ COLECCIONES
    coleccionesPredefinidas: [
        { id: 'accion', nombre: '🎬 Acción', filtro: (item) => (item.genero||'').toLowerCase().includes('acción') },
        { id: 'comedia', nombre: '😂 Comedia', filtro: (item) => (item.genero||'').toLowerCase().includes('comedia') },
        { id: 'drama', nombre: '🎭 Drama', filtro: (item) => (item.genero||'').toLowerCase().includes('drama') },
        { id: 'terror', nombre: '👻 Terror', filtro: (item) => (item.genero||'').toLowerCase().includes('terror') },
        { id: 'infantil', nombre: '🧸 Infantil', filtro: (item) => (item.genero||'').toLowerCase().includes('infantil') || item.categoria === 'Infantil' },
        { id: 'deportes', nombre: '⚽ Deportes', filtro: (item) => item.categoria === 'Deportes' },
        { id: 'noticias', nombre: '📰 Noticias', filtro: (item) => item.categoria === 'Noticias' }
    ],

    obtenerColeccion(id, items) {
        const col = this.coleccionesPredefinidas.find(c => c.id === id);
        return col ? items.filter(col.filtro) : [];
    },

    // 🎯 RECOMENDACIONES
    async obtenerRecomendaciones(tipo, excludeId) {
        try {
            const userId = this.getUserId();
            const historialSnap = await this.db.collection('reproducciones').where('userId', '==', userId).orderBy('fecha', 'desc').limit(10).get();
            const generosVistos = new Set();
            historialSnap.forEach(doc => { const d = doc.data(); if (d.genero) generosVistos.add(d.genero.toLowerCase()); });
            const collection = tipo === 'pelicula' ? 'peliculas' : 'series';
            const snap = await this.db.collection(collection).get();
            const recs = [];
            snap.forEach(doc => {
                const d = doc.data();
                if (doc.id === excludeId) return;
                const g = (d.genero||'').toLowerCase();
                if (generosVistos.size === 0 || [...generosVistos].some(gv => g.includes(gv))) recs.push({ id: doc.id, ...d });
            });
            return recs.slice(0, 10);
        } catch (e) { return []; }
    },

    // 🎨 UI HELPERS
    crearCardContinuarViendo(item, onClick) {
        const card = document.createElement('div');
        card.className = 'card';
        card.style.position = 'relative';
        card.innerHTML = `
            <div style="position:absolute;top:8px;left:8px;background:var(--accent,#e50914);color:#fff;padding:3px 8px;border-radius:6px;font-size:10px;font-weight:700;z-index:5"><i class="fas fa-play-circle"></i> ${item.porcentaje}%</div>
            <div style="position:absolute;bottom:0;left:0;right:0;height:4px;background:rgba(0,0,0,0.5);z-index:5"><div style="width:${item.porcentaje}%;height:100%;background:var(--accent,#e50914)"></div></div>
            <img src="${item.poster || 'https://via.placeholder.com/240x135/141414/fff?text=TV'}" onerror="this.src='https://via.placeholder.com/240x135/141414/fff?text=TV'">
            <div class="card-overlay"><div class="card-title">${item.nombre}</div><div class="card-info"><i class="fas fa-clock"></i> ${Math.floor(item.timestamp/60)}min vistos</div></div>
        `;
        card.onclick = onClick;
        return card;
    },

    crearCardMiLista(item, onClick, onRemove) {
        const card = document.createElement('div');
        card.className = (item.tipo === 'pelicula' || item.tipo === 'serie') ? 'card movie-card' : 'card';
        card.style.position = 'relative';
        card.innerHTML = `
            <button class="remove-btn" style="position:absolute;top:8px;right:8px;background:rgba(0,0,0,0.8);border:none;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;z-index:10;font-size:12px"><i class="fas fa-times"></i></button>
            <img src="${item.poster || 'https://via.placeholder.com/180x270/141414/fff?text=?'}" onerror="this.src='https://via.placeholder.com/180x270/141414/fff?text=?'">
            <div class="card-overlay"><div class="card-title">${item.nombre}</div><div class="card-info"><i class="fas fa-${item.tipo==='pelicula'?'film':item.tipo==='serie'?'tv':'broadcast-tower'}"></i> ${item.tipo}</div></div>
        `;
        card.querySelector('.remove-btn').onclick = (e) => { e.stopPropagation(); if (onRemove) onRemove(item); };
        card.onclick = onClick;
        return card;
    }
};

// ✅ Auto-inicializar SOLO cuando el DOM esté listo
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => NubaraCore.init());
} else {
    NubaraCore.init();
}
