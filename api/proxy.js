export const config = {
  runtime: 'edge'
};

export default async function handler(request) {
  const url = new URL(request.url);
  const targetUrl = url.searchParams.get('url');

  if (!targetUrl) {
    return new Response(JSON.stringify({ error: 'Falta ?url=' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': new URL(targetUrl).origin,
        'Accept': '*/*'
      },
      redirect: 'follow'
    });

    if (!response.ok) {
      return new Response('Error del servidor original', { status: response.status });
    }

    const contentType = response.headers.get('content-type') || '';
    const isM3U8 = contentType.includes('mpegurl') || targetUrl.includes('.m3u8');

    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Range, Content-Type',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    };

    if (isM3U8) {
      const text = await response.text();
      const baseUrl = new URL(targetUrl);
      const proxyBase = url.origin;

      const lines = text.split('\n').map(line => {
        const t = line.trim();
        if (!t || t.startsWith('#')) return line;
        
        let abs;
        if (t.startsWith('http')) abs = t;
        else if (t.startsWith('/')) abs = baseUrl.origin + t;
        else abs = baseUrl.origin + baseUrl.pathname.replace(/[^/]*$/, '') + t;
        
        return `${proxyBase}/api/proxy?url=${encodeURIComponent(abs)}`;
      }).join('\n');

      headers['Content-Type'] = 'application/vnd.apple.mpegurl';
      return new Response(lines, { status: 200, headers });
    }

    headers['Content-Type'] = contentType || 'video/mp2t';
    return new Response(response.body, { status: 200, headers });

  } catch (error) {
    return new Response('Error: ' + error.message, { status: 502 });
  }
}
