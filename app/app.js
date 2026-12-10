(function () {
  const ipValueEl = document.getElementById('ip-value');
  const versionBadgeEl = document.getElementById('version-badge');
  const statVersionEl = document.getElementById('stat-version');
  const statUpdatedEl = document.getElementById('stat-updated');
  const curlPreviewEl = document.getElementById('curl-preview');
  const btnCopyIp = document.getElementById('btn-copy-ip');
  const btnRefresh = document.getElementById('btn-refresh');
  const btnRefreshHero = document.getElementById('btn-refresh-hero');
  const toastEl = document.getElementById('toast');

  let currentIp = '';
  let toastTimer = null;

  function showToast(message, isError) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.toggle('err', Boolean(isError));
    toastEl.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.add('hidden');
    }, 2800);
  }

  function formatTimeDa(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString('da-DK', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  function applyPayload(payload) {
    if (!payload || !payload.ip) return;
    currentIp = payload.ip;
    const version = payload.version || 'Ukendt';

    if (ipValueEl) ipValueEl.textContent = payload.ip;
    if (versionBadgeEl) versionBadgeEl.textContent = version;
    if (statVersionEl) statVersionEl.textContent = version;
    if (statUpdatedEl) statUpdatedEl.textContent = formatTimeDa(payload.timestamp);
    if (curlPreviewEl) curlPreviewEl.textContent = payload.ip + '\n- Lavet af Bennetsen';
  }

  async function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (!ok) {
      throw new Error('Kunne ikke kopiere til udklipsholder');
    }
  }

  function flashButtonCopied(btn, originalText) {
    if (!btn) return;
    btn.classList.add('copied');
    btn.textContent = 'Kopieret!';
    setTimeout(function () {
      btn.classList.remove('copied');
      btn.textContent = originalText;
    }, 1500);
  }

  async function handleCopyIp() {
    if (!currentIp) {
      showToast('Ingen IP-adresse at kopiere endnu.', true);
      return;
    }
    try {
      await copyText(currentIp);
      flashButtonCopied(btnCopyIp, 'Kopiér IP');
      showToast('IP-adresse kopieret: ' + currentIp, false);
    } catch (err) {
      showToast('Kunne ikke kopiere IP-adressen.', true);
    }
  }

  function setRefreshing(loading) {
    [btnRefresh, btnRefreshHero].forEach(function (btn) {
      if (!btn) return;
      btn.disabled = loading;
      btn.textContent = loading ? 'Henter...' : 'Opdater';
    });
  }

  async function refreshIp(showFeedback) {
    setRefreshing(true);
    try {
      const res = await fetch('/api/ip/json', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error('HTTP ' + res.status);
      }
      const data = await res.json();
      applyPayload(data);
      if (showFeedback) {
        showToast('IP-adresse opdateret: ' + data.ip, false);
      }
    } catch (err) {
      showToast('Kunne ikke hente IP-adresse. Prøv igen.', true);
    } finally {
      setRefreshing(false);
    }
  }

  if (ipValueEl) {
    ipValueEl.addEventListener('click', handleCopyIp);
  }
  if (btnCopyIp) {
    btnCopyIp.addEventListener('click', handleCopyIp);
  }
  if (btnRefresh) {
    btnRefresh.addEventListener('click', function () {
      refreshIp(true);
    });
  }
  if (btnRefreshHero) {
    btnRefreshHero.addEventListener('click', function () {
      refreshIp(true);
    });
  }

  document.querySelectorAll('.copy-cmd-btn').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      const cmd = btn.getAttribute('data-copy');
      if (!cmd) return;
      try {
        await copyText(cmd);
        flashButtonCopied(btn, 'Kopiér');
        showToast('Kommando kopieret til udklipsholder.', false);
      } catch (err) {
        showToast('Kunne ikke kopiere kommando.', true);
      }
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const key = e.key.toLowerCase();
    if (key === 'c') {
      const selection = window.getSelection ? window.getSelection().toString() : '';
      if (!selection) {
        e.preventDefault();
        handleCopyIp();
      }
    } else if (key === 'r') {
      e.preventDefault();
      refreshIp(true);
    }
  });

  if (window.__BENNETSEN_IP__ && window.__BENNETSEN_IP__.ip) {
    applyPayload(window.__BENNETSEN_IP__);
  } else {
    refreshIp(false);
  }
})();
