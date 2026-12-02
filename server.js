import express from 'express';
import cors from 'cors';
import crypto from 'crypto';

const app = express();
const PORT = process.env.PORT || 3000;

// 🔐 CLAVE SECRETA (cámbiala por algo único tuyo)
const SECRET_KEY = process.env.SECRET_KEY || 'nubaraplay-2026-secret-key-change-this';
const TOKEN_EXPIRY = 5 * 60 * 1000; // 5 minutos

// ✅ Dominios autorizados
const DOMINIOS_AUTORIZADOS = [
  'speedyxa.github.io',
  'nubaraplay.vercel.app',
  'nubaraplay.com',
  'localhost'
];

app.use(cors());

// 🔐 GENERAR TOKEN
app.get('/generate-token', (req, res) => {
  const targetUrl = req.query.url;
  
  if (!targetUrl) {
    return res.status(400).json({ error: 'Falta ?url=' });
  }
  
  // Validar que viene de nuestro sitio
  const referer = req.headers.referer || '';
  const esValido = DOMINIOS_AUTORIZADOS.some(d => referer.includes(d));
  
  if (!esValido && process.env.NODE_ENV === 'production') {
    return res.status(403).json({ error: 'Origen no autorizado' });
  }
  
  // Generar token
  const timestamp = Date.now();
  const data = `${targetUrl}|${timestamp}`;
  const signature = crypto.createHmac('sha256', SECRET_KEY).update(data).digest('hex');
  const token = `${timestamp}|${signature}`;
  
  // URL segura
  const secureUrl = `https://${req.headers.host}/?url=${encodeURIComponent(targetUrl)}&token=${token}`;
  
  res.json({ secureUrl, expires: TOKEN_EXPIRY / 1000 });
});

// 🔐 PROXY CON VALIDACIÓN DE TOKEN
app.get('/', async (req, res) => {
  const targetUrl = req.query.url;
  const token = req.query.token;
  
  if (!targetUrl) {
    return res.status(400).json({ error: 'Falta ?url=' });
  }
  
  // ✅ VALIDAR TOKEN
  if (!token || !validarToken(targetUrl, token)) {
    console.log(`🚫 Token inválido o expirado desde: ${req.headers.referer || 'desconocido'}`);
    return res.status(403).json({ error: 'Token inválido o expirado' });
  }
  
  // ✅ VALIDAR REFERER
  const referer = req.headers.referer || '';
  const esValido = DOMINIOS_AUTORIZADOS.some(d => referer.includes(d));
  
  if (!esValido && process.env.NODE_ENV === 'production') {
    console.log(`🚫 Acceso bloqueado desde: ${referer}`);
    return res.status(403).json({ error: 'Origen no autorizado' });
  }
  
  try {
    const response = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'Referer': new URL(targetUrl).origin
      }
    });
    
    if (!response.ok) {
      return res.status(response.status).send('Error del servidor original');
    }
    
    const contentType = response.headers.get('content-type') || '';
    const isM3U8 = contentType.includes('mpegurl') || targetUrl.includes('.m3u8');
    
    res.set('Access-Control-Allow-Origin', '*');
    
    if (isM3U8) {
      res.set('Content-Type', 'application/vnd.apple.mpegurl');
      const text = await response.text();
      const baseUrl = new URL(targetUrl);
      const proxyBase = `https://${req.headers.host}`;
      
      const lines = text.split('\n').map(line => {
        const t = line.trim();
        if (!t || t.startsWith('#')) return line;
        
        let abs;
        if (t.startsWith('http')) abs = t;
        else if (t.startsWith('/')) abs = baseUrl.origin + t;
        else abs = baseUrl.origin + baseUrl.pathname.replace(/[^/]*$/, '') + t;
        
        // ✅ Generar token para URLs internas del M3U8
        const timestamp = Date.now();
        const data = `${abs}|${timestamp}`;
        const signature = crypto.createHmac('sha256', SECRET_KEY).update(data).digest('hex');
        const newToken = `${timestamp}|${signature}`;
        
        return `${proxyBase}/?url=${encodeURIComponent(abs)}&token=${newToken}`;
      }).join('\n');
      
      return res.send(lines);
    }
    
    res.set('Content-Type', contentType || 'video/mp2t');
    response.body.pipe(res);
    
  } catch (error) {
    res.status(502).send('Error: ' + error.message);
  }
});

// ✅ FUNCIÓN PARA VALIDAR TOKEN
function validarToken(url, token) {
  try {
    const [timestamp, signature] = token.split('|');
    const data = `${url}|${timestamp}`;
    const expectedSignature = crypto.createHmac('sha256', SECRET_KEY).update(data).digest('hex');
    
    if (signature !== expectedSignature) return false;
    if (Date.now() - parseInt(timestamp) > TOKEN_EXPIRY) return false;
    
    return true;
  } catch (e) {
    return false;
  }
}

app.listen(PORT, () => {
  console.log(`🔐 Proxy seguro corriendo en puerto ${PORT}`);
});
