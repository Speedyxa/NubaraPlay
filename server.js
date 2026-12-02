import express from 'express';
import cors from 'cors';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());

// ✅ Manejo global de errores para que no crashee el servidor
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
});

// Helper: reintentar fetch si falla
async function fetchWithRetry(url, options, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try {
      const response = await fetch(url, options);
      if (response.ok) return response;
      if (i < retries) {
        console.log(`Intento ${i + 1} falló (${response.status}), reintentando...`);
        await new Promise(r => setTimeout(r, 500));
      } else {
        return response;
      }
    } catch (err) {
      if (i < retries) {
        console.log(`Error en intento ${i + 1}: ${err.message}, reintentando...`);
        await new Promise(r => setTimeout(r, 500));
      } else {
        throw err;
      }
    }
  }
}

app.get('/', async (req, res) => {
  const targetUrl = req.query.url;
  
  if (!targetUrl) {
    return res.status(400).json({ error: 'Falta ?url=' });
  }

  try {
    const response = await fetchWithRetry(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': new URL(targetUrl).origin,
        'Accept': '*/*',
        'Connection': 'keep-alive'
      },
      redirect: 'follow'
    });

    if (!response.ok) {
      return res.status(response.status).send('Error del servidor original: ' + response.status);
    }

    const contentType = response.headers.get('content-type') || '';
    const isM3U8 = contentType.includes('mpegurl') || targetUrl.includes('.m3u8');

    res.set('Access-Control-Allow-Origin', '*');
    res.set('Cache-Control', 'public, max-age=3');

    // ✅ CASO 1: M3U8 - reescribir URLs internas
    if (isM3U8) {
      res.set('Content-Type', 'application/vnd.apple.mpegurl');
      const text = await response.text();
      const baseUrl = new URL(targetUrl);
      const proxyBase = 'https://nubaraplay-production.up.railway.app';
      
      const lines = text.split('\n').map(line => {
        const t = line.trim();
        if (!t || t.startsWith('#')) return line;
        
        let abs;
        if (t.startsWith('http')) {
          abs = t;
        } else if (t.startsWith('/')) {
          abs = baseUrl.origin + t;
        } else {
          abs = baseUrl.origin + baseUrl.pathname.replace(/[^/]*$/, '') + t;
        }
        
        return `${proxyBase}/?url=${encodeURIComponent(abs)}`;
      }).join('\n');
      
      return res.send(lines);
    }

    // ✅ CASO 2: Segmentos .ts y otros binarios
    // Usar Readable.fromWeb() que es la forma CORRECTA en Node 18+
    res.set('Content-Type', contentType || 'video/mp2t');
    
    if (response.body) {
      const nodeStream = Readable.fromWeb(response.body);
      
      // Manejar errores del stream
      nodeStream.on('error', (err) => {
        console.error('Stream error:', err.message);
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.end();
        }
      });
      
      res.on('error', (err) => {
        console.error('Response error:', err.message);
        nodeStream.destroy();
      });
      
      // Cerrar el stream si el cliente se desconecta
      req.on('close', () => {
        nodeStream.destroy();
      });
      
      await pipeline(nodeStream, res);
    } else {
      // Fallback: leer todo en buffer (para archivos pequeños)
      const buffer = await response.arrayBuffer();
      res.send(Buffer.from(buffer));
    }

  } catch (error) {
    console.error('Proxy error:', error.message);
    if (!res.headersSent) {
      res.status(502).send('Error: ' + error.message);
    } else {
      res.end();
    }
  }
});

app.listen(PORT, () => {
  console.log(`Proxy corriendo en puerto ${PORT}`);
});
