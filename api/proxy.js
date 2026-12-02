export default async function handler(req, res) {
  const targetUrl = req.query.url;
  
  if (!targetUrl) {
    return res.status(400).json({ error: 'Falta ?url=' });
  }

  try {
    const response = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': new URL(targetUrl).origin
      }
    });

    const contentType = response.headers.get('content-type') || 'application/vnd.apple.mpegurl';
    
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', contentType);

    if (contentType.includes('mpegurl') || targetUrl.includes('.m3u8')) {
      const text = await response.text();
      const baseUrl = new URL(targetUrl);
      const proxyBase = req.headers.host;

      const rewritten = text.split('\n').map(line => {
        const t = line.trim();
        if (!t || t.startsWith('#')) return line;
        
        let abs;
        if (t.startsWith('http')) abs = t;
        else if (t.startsWith('/')) abs = baseUrl.origin + t;
        else abs = baseUrl.origin + baseUrl.pathname.replace(/[^/]*$/, '') + t;
        
        return `https://${proxyBase}/api/proxy?url=${encodeURIComponent(abs)}`;
      }).join('\n');

      return res.status(200).send(rewritten);
    }

    const buffer = await response.arrayBuffer();
    return res.status(200).send(Buffer.from(buffer));

  } catch (error) {
    return res.status(502).json({ error: error.message });
  }
}
