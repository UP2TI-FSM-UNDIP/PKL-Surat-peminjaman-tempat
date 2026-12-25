// Reverse proxy di port yang dituju gateway untuk /peminjaman-ruang/* (prefix TIDAK dibuang gateway).
// Membuang prefix lalu meneruskan ke Laravel dengan X-Forwarded-Prefix agar URL Inertia tetap memuat prefix.
// PROXY_ROUTES="/peminjaman-ruang/staging=http://127.0.0.1:20084,/peminjaman-ruang=http://127.0.0.1:20082"
import http from 'node:http';

export function parseRoutes(spec) {
  return spec
    .split(',')
    .map((r) => r.trim().split('='))
    .map(([prefix, target]) => ({ prefix: prefix.replace(/\/$/, ''), target: new URL(target) }))
    .sort((a, b) => b.prefix.length - a.prefix.length);
}

export function resolve(routes, url) {
  for (const r of routes) {
    if (url === r.prefix || url.startsWith(r.prefix + '/') || url.startsWith(r.prefix + '?')) {
      const rest = url.slice(r.prefix.length);
      return { route: r, path: rest.startsWith('/') ? rest : '/' + rest };
    }
  }
  return null;
}

export function createProxy(routes) {
  return http.createServer((req, res) => {
    const hit = resolve(routes, req.url);
    if (!hit) {
      res.writeHead(404).end();
      return;
    }
    const xff = req.headers['x-forwarded-for'];
    const upstream = http.request(
      {
        hostname: hit.route.target.hostname,
        port: hit.route.target.port,
        method: req.method,
        path: hit.path,
        headers: {
          ...req.headers,
          'x-forwarded-prefix': hit.route.prefix,
          'x-forwarded-for': xff ? `${xff}, ${req.socket.remoteAddress}` : req.socket.remoteAddress,
        },
      },
      (up) => {
        // Nama file di build/assets memuat hash isi, jadi aman disimpan browser selamanya.
        const immutable = up.statusCode === 200 && hit.path.startsWith('/build/assets/');
        res.writeHead(
          up.statusCode,
          immutable ? [...up.rawHeaders, 'Cache-Control', 'public, max-age=31536000, immutable'] : up.rawHeaders,
        );
        up.pipe(res);
      },
    );
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
  });
}

// Bukan cek argv[1]: di bawah PM2 argv[1] adalah ProcessContainer, bukan skrip ini.
if (process.env.PROXY_ROUTES) {
  const routes = parseRoutes(process.env.PROXY_ROUTES);
  const port = Number(process.env.PROXY_PORT ?? 20081);
  createProxy(routes).listen(port, process.env.PROXY_HOST ?? '0.0.0.0', () =>
    console.log(`prefix-proxy :${port} ->`, routes.map((r) => `${r.prefix}=${r.target.origin}`).join(' ')),
  );
}
