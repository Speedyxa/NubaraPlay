// 🔐 GENERAR TOKEN SEGURO
import crypto from 'crypto';

const SECRET_KEY = process.env.SECRET_KEY || 'nubaraplay-2026-secret-key-change-this';
const TOKEN_EXPIRY = 5 * 60 * 1000;

const DOMINIOS_AUTORIZADOS = [
  'nubaraplay.vercel.app',
  'speedyxa.github.io',
  'nubaraplay.com',
  'localhost'
];

export default function handler(req, res) {
  const targetUrl = req.query.url;

  if (!targetUrl) {
    return res.status(400).json({ error: 'Falta ?url=' });
  }

  // ✅ VALIDAR REFERER
  const referer = req.headers.referer || '';
  const esValido = DOMINIOS_AUTORIZADOS.some(d => referer.includes(d));

  if (!esValido) {
    return res.status(403).json({ error: 'Origen no autorizado' });
  }

  // ✅ GENERAR TOKEN
  const timestamp = Date.now();
  const data = `${targetUrl}|${timestamp}`;
  const signature = crypto.createHmac('sha256', SECRET_KEY).update(data).digest('hex');
  const token = `${timestamp}|${signature}`;

  const secureUrl = `https://${req.headers.host}/api/proxy?url=${encodeURIComponent(targetUrl)}&token=${token}`;

  res.json({ secureUrl, expires: TOKEN_EXPIRY / 1000 });
}
