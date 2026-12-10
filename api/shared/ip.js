const net = require('net');

const CLI_USER_AGENT_RE =
  /\b(curl|wget|httpie|fetch|libfetch|powershell|windowspowershell|pwsh|invoke-restmethod|invoke-webrequest|python-requests|python-urllib|httpx|aiohttp|go-http-client|java|okhttp|axios|node-fetch|undici|ruby|php|perl|lwp|libwww|busybox|lynx|w3m|links|mikrotik|dart|insomnia|postmanruntime)\b/i;

const IP_HEADER_ORDER = [
  'x-azure-clientip',
  'x-forwarded-for',
  'client-ip',
  'x-client-ip',
  'x-real-ip',
];

/**
 * Retrieves a header value case-insensitively from a plain object or Map/Headers-like object.
 */
function getHeader(headers, name) {
  if (!headers || !name) return '';
  if (typeof headers.get === 'function') {
    return headers.get(name) || '';
  }
  const target = name.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(headers, target)) {
    return headers[target] || '';
  }
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === target) {
      return headers[key] || '';
    }
  }
  return '';
}

function unwrapMappedIPv4(value) {
  if (value.toLowerCase().startsWith('::ffff:')) {
    const mapped = value.slice(7);
    if (net.isIP(mapped) === 4) {
      return mapped;
    }
  }
  return null;
}

function validateIpCandidate(candidate) {
  if (!candidate) return null;
  const mappedV4 = unwrapMappedIPv4(candidate);
  if (mappedV4) return mappedV4;
  return net.isIP(candidate) !== 0 ? candidate : null;
}

/**
 * Normalizes a raw IP header token (handles quotes, bracketed IPv6, ::ffff: mapping, and optional :port).
 */
function normalizeIp(raw) {
  if (typeof raw !== 'string') return null;
  let candidate = raw.trim().replace(/^["']+|["']+$/g, '').trim();
  if (!candidate) return null;

  const bracketMatch = candidate.match(/^\[([^\]]+)\](?::\d{1,5})?$/);
  if (bracketMatch) {
    candidate = bracketMatch[1].trim();
  }

  // Check raw IP before attempting :port removal so bare IPv6 (e.g. 2001:db8::1) is never truncated.
  const direct = validateIpCandidate(candidate);
  if (direct) return direct;

  const portMatch = candidate.match(/^(.*):(\d{1,5})$/);
  if (portMatch) {
    const port = Number(portMatch[2]);
    if (port >= 0 && port <= 65535) {
      return validateIpCandidate(portMatch[1]);
    }
  }

  return null;
}

/**
 * Extracts the caller's public IP from Azure SWA / reverse-proxy headers or socket fallback.
 */
function extractClientIp(headers, fallbackAddress) {
  for (const headerName of IP_HEADER_ORDER) {
    const rawValue = getHeader(headers, headerName);
    if (!rawValue) continue;
    const entries = String(rawValue).split(',');
    for (const entry of entries) {
      const normalized = normalizeIp(entry);
      if (normalized) return normalized;
    }
  }

  const fallback = normalizeIp(fallbackAddress);
  return fallback || 'Ukendt';
}

function getIpVersion(ip) {
  const kind = net.isIP(ip);
  if (kind === 4) return 'IPv4';
  if (kind === 6) return 'IPv6';
  return 'Ukendt';
}

/**
 * Determines whether the caller should receive 'html', 'text', 'raw', or 'json'.
 */
function resolveResponseFormat(req, modeParam) {
  const explicit = String(modeParam || req?.query?.format || '')
    .trim()
    .toLowerCase();

  if (explicit === 'raw') return 'raw';
  if (explicit === 'json') return 'json';
  if (explicit === 'text' || explicit === 'plain') return 'text';
  if (explicit === 'html') return 'html';

  const accept = String(getHeader(req?.headers, 'accept')).toLowerCase();
  const userAgent = String(getHeader(req?.headers, 'user-agent'));

  if (accept.includes('application/json') && !accept.includes('text/html')) {
    return 'json';
  }
  if (accept.includes('text/plain') && !accept.includes('text/html')) {
    return 'text';
  }
  if (CLI_USER_AGENT_RE.test(userAgent)) {
    return 'text';
  }
  if (accept.includes('text/html')) {
    return 'html';
  }
  return 'text';
}

function formatTextResponse(ip) {
  return `${ip}\n- Lavet af Bennetsen\n`;
}

function formatRawResponse(ip) {
  return `${ip}\n`;
}

function buildJsonPayload(ip, now) {
  return {
    ip,
    version: getIpVersion(ip),
    credit: 'Lavet af Bennetsen',
    service: 'ip.bennetsen.dk',
    timestamp: (now || new Date()).toISOString(),
  };
}

module.exports = {
  normalizeIp,
  extractClientIp,
  getIpVersion,
  resolveResponseFormat,
  formatTextResponse,
  formatRawResponse,
  buildJsonPayload,
};
