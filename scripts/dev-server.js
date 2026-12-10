const fs = require('fs');
const http = require('http');
const path = require('path');
const ipHandler = require('../api/ip');

const APP_DIR = path.join(__dirname, '..', 'app');

const STATIC_MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
};

const ROUTE_MODE_MAP = {
  '/': undefined,
  '/index.html': undefined,
  '/raw': 'raw',
  '/json': 'json',
  '/text': 'text',
  '/plain': 'text',
};

function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = url.pathname;

      const staticFileMap = {
        '/style.css': 'style.css',
        '/app.js': 'app.js',
        '/favicon.svg': 'favicon.svg',
        '/robots.txt': 'robots.txt',
      };

      if (Object.prototype.hasOwnProperty.call(staticFileMap, pathname)) {
        const filePath = path.join(APP_DIR, staticFileMap[pathname]);
        const ext = path.extname(filePath);
        const content = fs.readFileSync(filePath);
        res.writeHead(200, {
          'Content-Type': STATIC_MIME[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache',
        });
        res.end(req.method === 'HEAD' ? undefined : content);
        return;
      }

      let mode;
      let isApiCall = false;

      if (Object.prototype.hasOwnProperty.call(ROUTE_MODE_MAP, pathname)) {
        mode = ROUTE_MODE_MAP[pathname];
        isApiCall = true;
      } else if (pathname === '/api/ip' || pathname === '/api/ip/') {
        mode = undefined;
        isApiCall = true;
      } else if (pathname.startsWith('/api/ip/')) {
        mode = pathname.slice('/api/ip/'.length).split('/')[0];
        isApiCall = true;
      } else if (!pathname.startsWith('/api/')) {
        // Emulate SWA navigationFallback -> /api/ip
        isApiCall = true;
      }

      if (!isApiCall) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }

      const query = {};
      for (const [k, v] of url.searchParams.entries()) {
        query[k] = v;
      }

      const context = {
        bindingData: { mode },
        res: null,
      };

      const fnReq = {
        method: req.method || 'GET',
        headers: req.headers,
        query,
        params: { mode },
        socketAddress: req.socket?.remoteAddress || '',
      };

      await ipHandler(context, fnReq);

      const fnRes = context.res || { status: 500, headers: {}, body: 'Internal Error' };
      res.writeHead(fnRes.status || 200, fnRes.headers || {});
      res.end(req.method === 'HEAD' ? undefined : fnRes.body);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(err?.message || 'Internal Server Error');
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 4280;
  const server = createServer();
  server.listen(port, () => {
    console.log(`Bennetsen IP dev server listening on http://localhost:${port}`);
  });
}

module.exports = { createServer };
