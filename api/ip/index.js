const {
  extractClientIp,
  resolveResponseFormat,
  formatTextResponse,
  formatRawResponse,
  buildJsonPayload,
} = require('../shared/ip');
const { renderHtml } = require('../shared/page');

module.exports = async function (context, req) {
  const clientIp = extractClientIp(req.headers, req.socketAddress);
  const modeParam = context.bindingData?.mode || req.params?.mode;
  const format = resolveResponseFormat(req, modeParam);
  const isHead = String(req.method || 'GET').toUpperCase() === 'HEAD';

  const headers = {
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    Pragma: 'no-cache',
    Vary: 'Accept, User-Agent',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  };

  let body = '';

  if (format === 'raw') {
    headers['Content-Type'] = 'text/plain; charset=utf-8';
    headers['Access-Control-Allow-Origin'] = '*';
    body = formatRawResponse(clientIp);
  } else if (format === 'json') {
    headers['Content-Type'] = 'application/json; charset=utf-8';
    headers['Access-Control-Allow-Origin'] = '*';
    body = JSON.stringify(buildJsonPayload(clientIp));
  } else if (format === 'html') {
    headers['Content-Type'] = 'text/html; charset=utf-8';
    body = renderHtml(buildJsonPayload(clientIp));
  } else {
    headers['Content-Type'] = 'text/plain; charset=utf-8';
    headers['Access-Control-Allow-Origin'] = '*';
    body = formatTextResponse(clientIp);
  }

  context.res = {
    status: 200,
    headers,
    body: isHead ? '' : body,
  };
};
