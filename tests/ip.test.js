const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const {
  normalizeIp,
  extractClientIp,
  getIpVersion,
  resolveResponseFormat,
  formatTextResponse,
  formatRawResponse,
  buildJsonPayload,
} = require('../api/shared/ip');
const { renderHtml } = require('../api/shared/page');
const { createServer } = require('../scripts/dev-server');

function httpRequest(port, reqPath, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method: options.method || 'GET',
        headers: options.headers || {},
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

test('normalizeIp handles IPv4, ports, quotes, mapped IPv4, and IPv6 safely', () => {
  assert.equal(normalizeIp('203.0.113.42'), '203.0.113.42');
  assert.equal(normalizeIp('203.0.113.42:51234'), '203.0.113.42');
  assert.equal(normalizeIp(' "198.51.100.7:443" '), '198.51.100.7');
  assert.equal(normalizeIp('::ffff:192.0.2.10'), '192.0.2.10');
  assert.equal(normalizeIp('[::ffff:192.0.2.10]:8080'), '192.0.2.10');
  assert.equal(normalizeIp('2001:db8::1'), '2001:db8::1');
  assert.equal(normalizeIp('2001:db8:85a3::8a2e:370:7334'), '2001:db8:85a3::8a2e:370:7334');
  assert.equal(normalizeIp('[2001:db8::1]:54321'), '2001:db8::1');
  assert.equal(normalizeIp('not-an-ip'), null);
  assert.equal(normalizeIp(''), null);
});

test('extractClientIp respects Azure proxy header priority and socket fallback', () => {
  assert.equal(
    extractClientIp({
      'x-azure-clientip': '198.51.100.5',
      'x-forwarded-for': '203.0.113.42:51234, 10.0.0.1',
    }),
    '198.51.100.5'
  );

  assert.equal(
    extractClientIp({
      'x-forwarded-for': 'invalid, 203.0.113.42:51234, 10.0.0.1',
    }),
    '203.0.113.42'
  );

  assert.equal(extractClientIp({}, '::ffff:127.0.0.1'), '127.0.0.1');
  assert.equal(extractClientIp({}, ''), 'Ukendt');
});

test('getIpVersion detects IPv4, IPv6, and Ukendt', () => {
  assert.equal(getIpVersion('203.0.113.42'), 'IPv4');
  assert.equal(getIpVersion('2001:db8::1'), 'IPv6');
  assert.equal(getIpVersion('Ukendt'), 'Ukendt');
});

test('resolveResponseFormat chooses format from mode, query, Accept, and User-Agent', () => {
  assert.equal(resolveResponseFormat({ headers: {} }, 'raw'), 'raw');
  assert.equal(resolveResponseFormat({ headers: {} }, 'json'), 'json');
  assert.equal(resolveResponseFormat({ headers: {} }, 'plain'), 'text');
  assert.equal(resolveResponseFormat({ headers: {}, query: { format: 'json' } }), 'json');
  assert.equal(
    resolveResponseFormat({
      headers: { 'user-agent': 'curl/8.5.0', accept: '*/*' },
    }),
    'text'
  );
  assert.equal(
    resolveResponseFormat({
      headers: { 'user-agent': 'curl/8.5.0', accept: 'application/json' },
    }),
    'json'
  );
  assert.equal(
    resolveResponseFormat({
      headers: {
        'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0.0.0',
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    }),
    'html'
  );
});

test('formatTextResponse, formatRawResponse, and buildJsonPayload format outputs cleanly', () => {
  assert.equal(formatTextResponse('203.0.113.42'), '203.0.113.42\n- Lavet af Bennetsen\n');
  assert.equal(formatRawResponse('203.0.113.42'), '203.0.113.42\n');
  const fixedDate = new Date('2026-12-10T09:49:04.000Z');
  assert.deepEqual(buildJsonPayload('203.0.113.42', fixedDate), {
    ip: '203.0.113.42',
    version: 'IPv4',
    credit: 'Lavet af Bennetsen',
    service: 'ip.bennetsen.dk',
    timestamp: '2026-12-10T09:49:04.000Z',
  });
});

test('renderHtml escapes XSS payloads in interpolated IP and inline JSON', () => {
  const html = renderHtml({
    ip: '<script>alert(1)</script>',
    version: 'Ukendt',
    credit: 'Lavet af Bennetsen',
    service: 'ip.bennetsen.dk',
    timestamp: '2026-12-10T09:49:04.000Z',
  });
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('\\u003cscript\\u003ealert(1)\\u003c/script\\u003e'));
});

test('app/index.html is in sync with renderHtml(null)', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.equal(indexHtml, renderHtml(null));
});

test('HTTP integration tests via dev-server', async (t) => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address();

  const curlRes = await httpRequest(port, '/', {
    headers: {
      'User-Agent': 'curl/8.5.0',
      Accept: '*/*',
      'X-Forwarded-For': '203.0.113.42:51234, 10.0.0.1',
    },
  });
  assert.equal(curlRes.status, 200);
  assert.match(curlRes.headers['content-type'], /^text\/plain/);
  assert.equal(curlRes.body, '203.0.113.42\n- Lavet af Bennetsen\n');

  const browserRes = await httpRequest(port, '/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'X-Forwarded-For': '203.0.113.42:51234, 10.0.0.1',
    },
  });
  assert.equal(browserRes.status, 200);
  assert.match(browserRes.headers['content-type'], /^text\/html/);
  assert.ok(browserRes.body.includes('Bennetsen IP'));
  assert.ok(browserRes.body.includes('203.0.113.42'));

  const rawRes = await httpRequest(port, '/raw', {
    headers: {
      'User-Agent': 'Mozilla/5.0',
      Accept: 'text/html',
      'X-Forwarded-For': '203.0.113.42:51234',
    },
  });
  assert.equal(rawRes.status, 200);
  assert.equal(rawRes.body, '203.0.113.42\n');

  const jsonRes = await httpRequest(port, '/json', {
    headers: { 'X-Forwarded-For': '203.0.113.42' },
  });
  assert.equal(jsonRes.status, 200);
  assert.match(jsonRes.headers['content-type'], /^application\/json/);
  const parsedJson = JSON.parse(jsonRes.body);
  assert.equal(parsedJson.ip, '203.0.113.42');
  assert.equal(parsedJson.version, 'IPv4');
  assert.equal(parsedJson.credit, 'Lavet af Bennetsen');
  assert.equal(parsedJson.service, 'ip.bennetsen.dk');

  const acceptJsonRes = await httpRequest(port, '/', {
    headers: {
      'User-Agent': 'curl/8.5.0',
      Accept: 'application/json',
      'X-Forwarded-For': '203.0.113.42',
    },
  });
  assert.equal(acceptJsonRes.status, 200);
  assert.match(acceptJsonRes.headers['content-type'], /^application\/json/);
  assert.equal(JSON.parse(acceptJsonRes.body).ip, '203.0.113.42');

  const ipv6BracketRes = await httpRequest(port, '/json', {
    headers: { 'X-Forwarded-For': '[2001:db8::1]:44321' },
  });
  assert.equal(ipv6BracketRes.status, 200);
  const parsedV6Bracket = JSON.parse(ipv6BracketRes.body);
  assert.equal(parsedV6Bracket.ip, '2001:db8::1');
  assert.equal(parsedV6Bracket.version, 'IPv6');

  const ipv6BareRes = await httpRequest(port, '/', {
    headers: {
      'User-Agent': 'curl/8.5.0',
      'X-Forwarded-For': '2001:db8::1',
    },
  });
  assert.equal(ipv6BareRes.status, 200);
  assert.equal(ipv6BareRes.body, '2001:db8::1\n- Lavet af Bennetsen\n');

  const headRes = await httpRequest(port, '/', {
    method: 'HEAD',
    headers: {
      'User-Agent': 'curl/8.5.0',
      'X-Forwarded-For': '203.0.113.42',
    },
  });
  assert.equal(headRes.status, 200);
  assert.equal(headRes.body, '');
  assert.match(headRes.headers['content-type'], /^text\/plain/);

  for (const [assetPath, expectedMime] of [
    ['/style.css', /^text\/css/],
    ['/app.js', /^application\/javascript/],
    ['/favicon.svg', /^image\/svg\+xml/],
  ]) {
    const assetRes = await httpRequest(port, assetPath);
    assert.equal(assetRes.status, 200);
    assert.match(assetRes.headers['content-type'], expectedMime);
  }
});
