function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function serializeForInlineScript(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function formatTimestampDa(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('da-DK', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Europe/Copenhagen',
  });
}

/**
 * Renders the Bennetsen IP HTML document.
 * When payload is null, generates the static fallback copy (app/index.html) that hydrates via /api/ip/json.
 */
function renderHtml(payload) {
  const hasPayload = Boolean(payload && payload.ip);
  const ipText = hasPayload ? payload.ip : 'Henter IP...';
  const versionText = hasPayload ? payload.version || 'Ukendt' : 'Henter...';
  const updatedText = hasPayload ? formatTimestampDa(payload.timestamp) : '—';
  const previewIp = hasPayload ? payload.ip : '<din-offentlige-ip>';
  const escapedIp = escapeHtml(ipText);
  const escapedVersion = escapeHtml(versionText);
  const escapedUpdated = escapeHtml(updatedText);
  const escapedPreviewIp = escapeHtml(previewIp);
  const initialJson = serializeForInlineScript(hasPayload ? payload : null);

  return `<!DOCTYPE html>
<html lang="da">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Bennetsen IP — Din offentlige IP-adresse</title>
  <meta name="description" content="Hurtigt, minimalistisk opslag af din offentlige IP-adresse til browser, cURL og scripts — lavet af Bennetsen.">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <div class="logo-dot" aria-hidden="true"></div>
      <div>
        <div class="brand-title">Bennetsen IP</div>
        <div class="brand-sub">ip.bennetsen.dk &middot; Offentlig IP-adresse</div>
      </div>
    </div>
    <div class="top-actions">
      <span id="version-badge" class="badge version-badge">${escapedVersion}</span>
      <button type="button" id="btn-refresh" class="btn secondary">Opdater</button>
    </div>
  </header>

  <main class="container">
    <div id="toast" class="toast hidden" role="status" aria-live="polite"></div>

    <section class="card hero-card" aria-labelledby="hero-eyebrow">
      <div id="hero-eyebrow" class="eyebrow">
        <span class="live-dot" aria-hidden="true"></span>
        DIN OFFENTLIGE IP-ADRESSE
      </div>

      <button
        type="button"
        id="ip-value"
        class="ip-display tabular-nums"
        title="Klik for at kopiere IP-adressen"
      >${escapedIp}</button>

      <div class="hero-actions">
        <button type="button" id="btn-copy-ip" class="btn primary">Kopiér IP</button>
        <button type="button" id="btn-refresh-hero" class="btn secondary">Opdater</button>
        <a href="/json" class="btn ghost">Åbn JSON</a>
      </div>

      <p class="muted hero-hint">Klik på IP-adressen eller tryk <kbd>C</kbd> for at kopiere</p>
    </section>

    <section class="stats-strip" aria-label="Detaljer">
      <div class="stat-card">
        <div class="stat-label">IP-version</div>
        <div id="stat-version" class="stat-value">${escapedVersion}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Tjeneste</div>
        <div class="stat-value">ip.bennetsen.dk</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Sidst hentet</div>
        <div id="stat-updated" class="stat-value tabular-nums">${escapedUpdated}</div>
      </div>
    </section>

    <section class="card cli-card" aria-labelledby="cli-heading">
      <div class="panel-head">
        <div>
          <h2 id="cli-heading">Brug i terminal, scripts &amp; apps</h2>
          <p class="muted">Hurtige endpoints med CORS aktiveret &mdash; klar til cURL, PowerShell og automation.</p>
        </div>
      </div>

      <div class="cmd-list">
        <div class="cmd-row">
          <div class="cmd-meta">
            <span class="cmd-label">cURL (standard)</span>
            <code class="cmd-code">curl -s https://ip.bennetsen.dk</code>
          </div>
          <button type="button" class="btn secondary small copy-cmd-btn" data-copy="curl -s https://ip.bennetsen.dk">Kopiér</button>
        </div>

        <div class="cmd-row">
          <div class="cmd-meta">
            <span class="cmd-label">cURL (kun IP til scripts)</span>
            <code class="cmd-code">curl -s https://ip.bennetsen.dk/raw</code>
          </div>
          <button type="button" class="btn secondary small copy-cmd-btn" data-copy="curl -s https://ip.bennetsen.dk/raw">Kopiér</button>
        </div>

        <div class="cmd-row">
          <div class="cmd-meta">
            <span class="cmd-label">JSON API</span>
            <code class="cmd-code">curl -s https://ip.bennetsen.dk/json</code>
          </div>
          <button type="button" class="btn secondary small copy-cmd-btn" data-copy="curl -s https://ip.bennetsen.dk/json">Kopiér</button>
        </div>

        <div class="cmd-row">
          <div class="cmd-meta">
            <span class="cmd-label">PowerShell</span>
            <code class="cmd-code">(Invoke-RestMethod https://ip.bennetsen.dk/raw).Trim()</code>
          </div>
          <button type="button" class="btn secondary small copy-cmd-btn" data-copy="(Invoke-RestMethod https://ip.bennetsen.dk/raw).Trim()">Kopiér</button>
        </div>
      </div>

      <div class="preview-box">
        <div class="preview-head">Eksempel på svar fra <code>curl -s https://ip.bennetsen.dk</code></div>
        <pre id="curl-preview" class="preview-pre">${escapedPreviewIp}\n- Lavet af Bennetsen</pre>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div>Lavet af Bennetsen &middot; ip.bennetsen.dk</div>
    <div>Returnerer kun din offentlige IP-adresse &mdash; ingen tracking, cookies eller logning.</div>
  </footer>

  <script>window.__BENNETSEN_IP__ = ${initialJson};</script>
  <script src="/app.js"></script>
</body>
</html>
`;
}

module.exports = {
  renderHtml,
  escapeHtml,
  serializeForInlineScript,
};
