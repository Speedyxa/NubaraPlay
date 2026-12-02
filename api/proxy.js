// 🔐 PROXY SEGURO - Vercel Functions
import crypto from 'crypto';

const SECRET_KEY = process.env.SECRET_KEY || 'nubaraplay-2026-secret-key-change-this';
const TOKEN_EXPIRY = 5 * 60 * 1000; // 5 minutos

const DOMINIOS_AUTORIZADOS = [
  'nubaraplay.vercel.app',
  'speedyxa.github.io',
  'nubaraplay.com',
  'localhost'
];

export default function handler(req, res) {
  const targetUrl = req.query.url;
  const token = req.query.token;

  if (!targetUrl) {
    return res.status(400).json({ error: 'Falta ?url=' });
  }

  // ✅ VALIDAR TOKEN
  if (!token || !validarToken(targetUrl, token)) {
    console.log(`🚫 Token inválido desde: ${req.headers.referer || 'desconocido'}`);
    return res.status(403).json({ error: 'Token inválido o expirado' });
  }

  // ✅ VALIDAR REFERER
  const referer = req.headers.referer || '';
  const esValido = DOMINIOS_AUTORIZADOS.some(d => referer.includes(d));
  
  if (!esValido) {
    console.log(`🚫 Acceso bloqueado desde: ${referer}`);
    return res.status(403).json({ error: 'Origen no autorizado' });
  }

  // ✅ HACER PROXY
  fetch(targetUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      'Referer': new URL(targetUrl).origin
    }
  })
  .then(response => {
    if (!response.ok) {
      return res.status(response.status).send('Error del servidor original');
    }

    const contentType = response.headers.get('content-type') || '';
    const isM3U8 = contentType.includes('mpegurl') || targetUrl.includes('.m3u8');

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-cache');

    if (isM3U8) {
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      return response.text().then(text => {
        const baseUrl = new URL(targetUrl);
        const proxyBase = `https://${req.headers.host}`;

        const lines = text.split('\n').map(line => {
          const t = line.trim();
          if (!t || t.startsWith('#')) return line;

          let abs;
          if (t.startsWith('http')) abs = t;
          else if (t.startsWith('/')) abs = baseUrl.origin + t;
          else abs = baseUrl.origin + baseUrl.pathname.replace(/[^/]*$/, '') + t;

          // ✅ Token para URLs internas
          const timestamp = Date.now();
          const data = `${abs}|${timestamp}`;
          const signature = crypto.createHmac('sha256', SECRET_KEY).update(data).digest('hex');
          const newToken = `${timestamp}|${signature}`;

          return `${proxyBase}/api/proxy?url=${encodeURIComponent(abs)}&token=${newToken}`;
        }).join('\n');

        res.send(lines);
      });
    }

    res.setHeader('Content-Type', contentType || 'video/mp2t');
    response.body.pipe(res);
  })
  .catch(error => {
    res.status(502).send('Error: ' + error.message);
  });
}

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
