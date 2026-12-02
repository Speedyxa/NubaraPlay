import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());

app.get('/', (req, res) => {
  const targetUrl = req.query.url;
  
  if (!targetUrl) {
    return res.status(400).json({ error: 'Falta ?url=' });
  }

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

    res.set('Access-Control-Allow-Origin', '*');

    if (isM3U8) {
      res.set('Content-Type', 'application/vnd.apple.mpegurl');
      return response.text().then(text => {
        const baseUrl = new URL(targetUrl);
        
        // ✅ FIX DEFINITIVO: URL HTTPS HARDCODEADA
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
        
        res.send(lines);
      });
    }

    res.set('Content-Type', contentType || 'video/mp2t');
    response.body.pipe(res);
  })
  .catch(error => {
    res.status(502).send('Error: ' + error.message);
  });
});

app.listen(PORT, () => {
  console.log(`Proxy corriendo en puerto ${PORT}`);
});
