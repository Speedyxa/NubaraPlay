/**
 * NubaraPlay Core - Funciones compartidas estilo Emby
 * Incluye: Continuar viendo, Mi Lista, Auto-play, Búsqueda, Colecciones, etc.
 */

const NubaraCore = {
    // ============================================
    // 🔥 FIREBASE CONFIG
    // ============================================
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

    // ============================================
    // 🚀 INICIALIZACIÓN
    // ============================================
    init() {
        if (!firebase.apps.length) firebase.initializeApp(this.firebaseConfig);
        this.db = firebase.firestore();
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

    // ============================================
    // ⏯️ CONTINUAR VIENDO (Resume Playback)
    // ============================================
    async guardarProgreso(contenidoId, tipo, timestamp, duracion, nombre) {
        try {
            const userId = this.getUserId();
            const progreso = {
                contenidoId,
                tipo,
                nombre: nombre || 'Sin nombre',
                timestamp: Math.floor(timestamp),
                duracion: Math.floor(duracion),
                porcentaje: duracion > 0 ? Math.floor((timestamp / duracion) * 100) : 0,
                userId,
                fecha: new Date(),
                dispositivo: /Mobi|Android/i.test(navigator.userAgent) ? 'Móvil' : 'Escritorio'
            };

            // Guardar en subcolección del usuario
            await this.db.collection('progreso')
                .doc(userId)
                .collection('items')
                .doc(contenidoId)
                .set(progreso, { merge: true });

            console.log('✅ Progreso guardado:', progreso.porcentaje + '%');
        } catch (e) {
            console.error('❌ Error guardando progreso:', e);
        }
    },

    async obtenerContinuarViendo() {
        try {
            const userId = this.getUserId();
            const snapshot = await this.db.collection('progreso')
                .doc(userId)
                .collection('items')
                .orderBy('fecha', 'desc')
                .limit(20)
                .get();

            const items = [];
            snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
            return items.filter(item => item.porcentaje < 95 && item.porcentaje > 5);
        } catch (e) {
            console.error('❌ Error obteniendo continuar viendo:', e);
            return [];
        }
    },

    // ============================================
    // ❤️ MI LISTA (Favoritos personalizados)
    // ============================================
    async toggleMiLista(contenidoId, tipo, nombre, poster) {
        try {
            const userId = this.getUserId();
            const ref = this.db.collection('miLista')
                .doc(userId)
                .collection('items')
                .doc(contenidoId);

            const doc = await ref.get();
            if (doc.exists) {
                await ref.delete();
                console.log('❌ Eliminado de Mi Lista');
                return false;
            } else {
                await ref.set({
                    contenidoId,
                    tipo,
                    nombre,
                    poster: poster || '',
                    userId,
                    fecha: new Date()
                });
                console.log('✅ Agregado a Mi Lista');
                return true;
            }
        } catch (e) {
            console.error('❌ Error en Mi Lista:', e);
            return null;
        }
    },

    async obtenerMiLista() {
        try {
            const userId = this.getUserId();
            const snapshot = await this.db.collection('miLista')
                .doc(userId)
                .collection('items')
                .orderBy('fecha', 'desc')
                .get();

            const items = [];
            snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
            return items;
        } catch (e) {
            console.error('❌ Error obteniendo Mi Lista:', e);
            return [];
        }
    },

    async estaEnMiLista(contenidoId) {
        try {
            const userId = this.getUserId();
            const doc = await this.db.collection('miLista')
                .doc(userId)
                .collection('items')
                .doc(contenidoId)
                .get();
            return doc.exists;
        } catch (e) {
            return false;
        }
    },

    // ============================================
    // 🔍 BÚSQUEDA GLOBAL
    // ============================================
    async buscarGlobal(query) {
        if (!query || query.length < 2) return { canales: [], peliculas: [], series: [] };

        const q = query.toLowerCase();
        const resultados = { canales: [], peliculas: [], series: [] };

        try {
            // Buscar en canales
            const canalesSnap = await this.db.collection('canales').get();
            canalesSnap.forEach(doc => {
                const data = doc.data();
                if ((data.nombre || '').toLowerCase().includes(q) ||
                    (data.categoria || '').toLowerCase().includes(q)) {
                    resultados.canales.push({ id: doc.id, ...data });
                }
            });

            // Buscar en películas
            const pelisSnap = await this.db.collection('peliculas').get();
            pelisSnap.forEach(doc => {
                const data = doc.data();
                const nombre = (data.titulo || data.nombre || '').toLowerCase();
                if (nombre.includes(q) || (data.genero || '').toLowerCase().includes(q)) {
                    resultados.peliculas.push({ id: doc.id, ...data });
                }
            });

            // Buscar en series
            const seriesSnap = await this.db.collection('series').get();
            seriesSnap.forEach(doc => {
                const data = doc.data();
                if ((data.nombre || '').toLowerCase().includes(q) ||
                    (data.genero || '').toLowerCase().includes(q)) {
                    resultados.series.push({ id: doc.id, ...data });
                }
            });

            return resultados;
        } catch (e) {
            console.error('❌ Error en búsqueda:', e);
            return resultados;
        }
    },

    // ============================================
    // 🏷️ COLECCIONES TEMÁTICAS
    // ============================================
    coleccionesPredefinidas: [
        { id: 'accion', nombre: '🎬 Acción y Aventura', filtro: (item) => (item.genero || '').toLowerCase().includes('acción') },
        { id: 'comedia', nombre: '😂 Comedia', filtro: (item) => (item.genero || '').toLowerCase().includes('comedia') },
        { id: 'drama', nombre: '🎭 Drama', filtro: (item) => (item.genero || '').toLowerCase().includes('drama') },
        { id: 'terror', nombre: '👻 Terror', filtro: (item) => (item.genero || '').toLowerCase().includes('terror') },
        { id: 'documentales', nombre: '🌍 Documentales', filtro: (item) => (item.genero || '').toLowerCase().includes('documental') },
        { id: 'infantil', nombre: '🧸 Infantil', filtro: (item) => (item.genero || '').toLowerCase().includes('infantil') || item.categoria === 'Infantil' },
        { id: 'deportes', nombre: '⚽ Deportes', filtro: (item) => item.categoria === 'Deportes' },
        { id: 'noticias', nombre: '📰 Noticias', filtro: (item) => item.categoria === 'Noticias' }
    ],

    obtenerColeccion(coleccionId, items) {
        const col = this.coleccionesPredefinidas.find(c => c.id === coleccionId);
        if (!col) return [];
        return items.filter(col.filtro);
    },

    // ============================================
    // 🎯 RECOMENDACIONES (basadas en historial)
    // ============================================
    async obtenerRecomendaciones(tipo, excludeId) {
        try {
            // Obtener historial del usuario
            const userId = this.getUserId();
            const historialSnap = await this.db.collection('reproducciones')
                .where('userId', '==', userId)
                .orderBy('fecha', 'desc')
                .limit(10)
                .get();

            const generosVistos = new Set();
            historialSnap.forEach(doc => {
                const data = doc.data();
                if (data.genero) generosVistos.add(data.genero.toLowerCase());
            });

            // Buscar contenido similar
            const collection = tipo === 'pelicula' ? 'peliculas' : 'series';
            const snap = await this.db.collection(collection).get();
            const recomendados = [];

            snap.forEach(doc => {
                const data = doc.data();
                if (doc.id === excludeId) return;
                const genero = (data.genero || '').toLowerCase();
                if (generosVistos.size === 0 || [...generosVistos].some(g => genero.includes(g))) {
                    recomendados.push({ id: doc.id, ...data });
                }
            });

            return recomendados.slice(0, 10);
        } catch (e) {
            console.error('❌ Error en recomendaciones:', e);
            return [];
        }
    },

    // ============================================
    // 📊 ESTADÍSTICAS DE USUARIO
    // ============================================
    async obtenerEstadisticasUsuario() {
        try {
            const userId = this.getUserId();
            const stats = {
                totalVistos: 0,
                tiempoTotal: 0,
                generosFavoritos: {},
                ultimoAcceso: null
            };

            const historialSnap = await this.db.collection('reproducciones')
                .where('userId', '==', userId)
                .get();

            stats.totalVistos = historialSnap.size;
            historialSnap.forEach(doc => {
                const data = doc.data();
                if (data.genero) {
                    stats.generosFavoritos[data.genero] = (stats.generosFavoritos[data.genero] || 0) + 1;
                }
            });

            return stats;
        } catch (e) {
            console.error('❌ Error en estadísticas:', e);
            return null;
        }
    },

    // ============================================
    // 🎨 UTILIDADES UI
    // ============================================
    crearCardContinuarViendo(item) {
        const card = document.createElement('div');
        card.className = 'card';
        card.style.position = 'relative';

        const progressBar = `<div style="position:absolute;bottom:0;left:0;right:0;height:4px;background:rgba(0,0,0,0.5);z-index:5">
            <div style="width:${item.porcentaje}%;height:100%;background:var(--accent,#e50914);transition:width 0.3s"></div>
        </div>`;

        const continueBadge = `<div style="position:absolute;top:8px;left:8px;background:var(--accent,#e50914);color:#fff;padding:3px 8px;border-radius:6px;font-size:10px;font-weight:700;z-index:5">
            <i class="fas fa-play-circle"></i> Continuar ${item.porcentaje}%
        </div>`;

        const poster = item.poster || item.logo || 'https://via.placeholder.com/240x135/141414/fff?text=TV';

        card.innerHTML = `
            ${continueBadge}
            ${progressBar}
            <img src="${poster}" onerror="this.src='https://via.placeholder.com/240x135/141414/fff?text=TV'">
            <div class="card-overlay">
                <div class="card-title">${item.nombre}</div>
                <div class="card-info"><i class="fas fa-clock"></i> ${Math.floor(item.timestamp / 60)}min restantes</div>
            </div>
        `;

        return card;
    },

    crearCardMiLista(item) {
        const card = document.createElement('div');
        card.className = item.tipo === 'pelicula' || item.tipo === 'serie' ? 'card movie-card' : 'card';

        const removeBtn = `<button class="remove-btn" style="position:absolute;top:8px;right:8px;background:rgba(0,0,0,0.8);border:none;color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;z-index:10;font-size:12px" title="Quitar de Mi Lista"><i class="fas fa-times"></i></button>`;

        card.innerHTML = `
            ${removeBtn}
            <img src="${item.poster || 'https://via.placeholder.com/180x270/141414/fff?text=?'}" onerror="this.src='https://via.placeholder.com/180x270/141414/fff?text=?'">
            <div class="card-overlay">
                <div class="card-title">${item.nombre}</div>
                <div class="card-info"><i class="fas fa-${item.tipo === 'pelicula' ? 'film' : item.tipo === 'serie' ? 'tv' : 'broadcast-tower'}"></i> ${item.tipo}</div>
            </div>
        `;

        card.querySelector('.remove-btn').onclick = async (e) => {
            e.stopPropagation();
            await this.toggleMiLista(item.id, item.tipo, item.nombre);
            card.remove();
        };

        return card;
    },

    // ============================================
    // 🔔 NOTIFICACIONES (simuladas con localStorage)
    // ============================================
    notificaciones: [],

    agregarNotificacion(titulo, mensaje, tipo = 'info') {
        const notif = {
            id: Date.now(),
            titulo,
            mensaje,
            tipo,
            fecha: new Date(),
            leida: false
        };
        this.notificaciones.unshift(notif);
        localStorage.setItem('nubaraNotificaciones', JSON.stringify(this.notificaciones.slice(0, 50)));
    },

    obtenerNotificaciones() {
        const stored = localStorage.getItem('nubaraNotificaciones');
        if (stored) this.notificaciones = JSON.parse(stored);
        return this.notificaciones;
    },

    marcarComoLeida(id) {
        const notif = this.notificaciones.find(n => n.id === id);
        if (notif) {
            notif.leida = true;
            localStorage.setItem('nubaraNotificaciones', JSON.stringify(this.notificaciones));
        }
    }
};

// Auto-inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => NubaraCore.init());
} else {
    NubaraCore.init();
}
