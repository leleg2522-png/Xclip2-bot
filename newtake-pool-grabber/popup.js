const DEFAULT_SERVER = 'https://xclip2-bot-production.up.railway.app';

const rtVal = document.getElementById('rtVal');
const webidVal = document.getElementById('webidVal');
const fpVal = document.getElementById('fpVal');
const sendBtn = document.getElementById('sendBtn');
const copyBtn = document.getElementById('copyBtn');
const statusBox = document.getElementById('statusBox');
const poolStats = document.getElementById('poolStats');
const settingsBox = document.getElementById('settingsBox');
const toggleSettings = document.getElementById('toggleSettings');
const serverUrlInput = document.getElementById('serverUrl');
const importTokenInput = document.getElementById('importToken');
const saveSettingsBtn = document.getElementById('saveSettings');

let captured = { refreshToken: '', webid: '', fpRequestId: '' };

function mask(v) {
  if (!v) return '';
  if (v.length <= 10) return '••••••';
  return `${v.slice(0, 4)}…${v.slice(-4)}`;
}

function showStatus(msg, kind = 'info') {
  statusBox.textContent = msg;
  statusBox.className = `status show ${kind}`;
}

function renderCaptured() {
  if (captured.refreshToken) {
    rtVal.textContent = `OK (${mask(captured.refreshToken)})`;
    rtVal.className = 'val ok';
  } else {
    rtVal.textContent = 'Belum ditemukan';
    rtVal.className = 'val err';
  }

  if (captured.webid) {
    webidVal.textContent = `OK (${mask(captured.webid)})`;
    webidVal.className = 'val ok';
  } else {
    webidVal.textContent = 'Kosong (opsional)';
    webidVal.className = 'val warn';
  }

  if (captured.fpRequestId) {
    fpVal.textContent = `OK (${mask(captured.fpRequestId)})`;
    fpVal.className = 'val ok';
  } else {
    fpVal.textContent = 'Opsional (refresh tab)';
    fpVal.className = 'val warn';
  }

  const ready = Boolean(captured.refreshToken);
  sendBtn.disabled = !ready;
  copyBtn.disabled = !ready;
}

function extractFromPageStorage() {
  let refreshToken = '';
  let webid = '';
  let fpRequestId = '';

  function inspectValue(key, raw) {
    if (!raw || typeof raw !== 'string') return;
    const lk = String(key || '').toLowerCase();
    if (!refreshToken && (lk === 'refreshtoken' || lk === 'refresh_token' || lk.includes('refreshtoken'))) {
      const cleaned = raw.replace(/^"|"$/g, '').trim();
      if (/^[A-Za-z0-9._~+/=:-]{8,}$/.test(cleaned)) refreshToken = cleaned;
    }
    if (!webid && (lk === 'webid' || lk === 'web_id')) {
      const cleaned = raw.replace(/^"|"$/g, '').trim();
      if (/^[A-Za-z0-9._:-]{3,256}$/.test(cleaned)) webid = cleaned;
    }
    if (!fpRequestId && lk.includes('fp') && lk.includes('request')) {
      const cleaned = raw.replace(/^"|"$/g, '').trim();
      if (/^[A-Za-z0-9._:-]{6,256}$/.test(cleaned)) fpRequestId = cleaned;
    }
    if (raw.startsWith('{') || raw.startsWith('[')) {
      try {
        const parsed = JSON.parse(raw);
        const queue = [parsed];
        while (queue.length) {
          const cur = queue.shift();
          if (!cur || typeof cur !== 'object') continue;
          for (const [k, v] of Object.entries(cur)) {
            const kl = k.toLowerCase();
            if (typeof v === 'string') {
              if (!refreshToken && (kl === 'refreshtoken' || kl === 'refresh_token') && v.length >= 8) refreshToken = v.trim();
              if (!webid && (kl === 'webid' || kl === 'web_id') && v.length >= 3) webid = v.trim();
              if (!fpRequestId && (kl === 'fprequestid' || kl === 'fp_request_id') && v.length >= 6) fpRequestId = v.trim();
            } else if (v && typeof v === 'object') {
              queue.push(v);
            }
          }
        }
      } catch {}
    }
  }

  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k) inspectValue(k, store.getItem(k));
      }
    } catch {}
  }

  // Also check document.cookie for webid
  try {
    for (const part of document.cookie.split(';')) {
      const idx = part.indexOf('=');
      if (idx > 0) {
        const k = part.slice(0, idx).trim();
        const v = decodeURIComponent(part.slice(idx + 1).trim());
        inspectValue(k, v);
      }
    }
  } catch {}

  return { refreshToken, webid, fpRequestId };
}

async function loadSettings() {
  const cfg = await chrome.storage.local.get(['serverUrl', 'importToken']);
  serverUrlInput.value = cfg.serverUrl || DEFAULT_SERVER;
  importTokenInput.value = cfg.importToken || '';
  if (!cfg.importToken) {
    settingsBox.classList.add('show');
  }
  return {
    serverUrl: (cfg.serverUrl || DEFAULT_SERVER).replace(/\/+$/, ''),
    importToken: (cfg.importToken || '').trim(),
  };
}

async function refreshPoolStats(serverUrl, importToken) {
  if (!importToken) return;
  try {
    const r = await fetch(`${serverUrl}/api/admin/newtake-pool/stats`, {
      headers: { Authorization: `Bearer ${importToken}` },
    });
    const j = await r.json();
    if (j?.ok && j.stats) {
      poolStats.textContent = `Pool Railway: ${j.stats.ready}/${j.stats.total} ready · ${j.stats.power} power`;
    }
  } catch {}
}

async function init() {
  const cfg = await loadSettings();
  refreshPoolStats(cfg.serverUrl, cfg.importToken);

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url || !/newtake\.ai/i.test(tab.url)) {
    rtVal.textContent = 'Buka www.newtake.ai dulu';
    rtVal.className = 'val err';
    webidVal.textContent = '-';
    fpVal.textContent = '-';
    showStatus('Buka tab www.newtake.ai yang sudah login lalu klik icon extension ini lagi.', 'info');
    return;
  }

  const sessionKey = `tab_${tab.id}`;
  const [fromHeader, execRes] = await Promise.all([
    chrome.storage.session.get([sessionKey]).then(o => o[sessionKey] || {}),
    chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractFromPageStorage }).catch(() => []),
  ]);

  const fromStorage = execRes?.[0]?.result || {};
  captured = {
    refreshToken: fromStorage.refreshToken || '',
    webid: fromHeader.webid || fromStorage.webid || '',
    fpRequestId: fromHeader.fpRequestId || fromStorage.fpRequestId || '',
  };
  renderCaptured();

  if (!captured.refreshToken) {
    showStatus('refreshToken belum ditemukan di tab ini. Pastikan kamu sudah login di www.newtake.ai.', 'error');
  }
}

toggleSettings.addEventListener('click', () => {
  settingsBox.classList.toggle('show');
});

saveSettingsBtn.addEventListener('click', async () => {
  const serverUrl = (serverUrlInput.value.trim() || DEFAULT_SERVER).replace(/\/+$/, '');
  const importToken = importTokenInput.value.trim();
  await chrome.storage.local.set({ serverUrl, importToken });
  settingsBox.classList.remove('show');
  showStatus('Pengaturan disimpan.', 'success');
  refreshPoolStats(serverUrl, importToken);
});

copyBtn.addEventListener('click', async () => {
  const payload = {
    refreshToken: captured.refreshToken,
    webid: captured.webid || '',
    ...(captured.fpRequestId ? { fpRequestId: captured.fpRequestId } : {}),
  };
  await navigator.clipboard.writeText(JSON.stringify(payload));
  showStatus('JSON akun tersalin ke clipboard.', 'success');
});

sendBtn.addEventListener('click', async () => {
  const cfg = await loadSettings();
  if (!cfg.importToken) {
    settingsBox.classList.add('show');
    showStatus('Isi Token Admin Import di Pengaturan dulu (cukup sekali).', 'error');
    return;
  }
  sendBtn.disabled = true;
  showStatus('Memverifikasi ke Newtake & menambahkan ke pool Railway...', 'info');
  try {
    const r = await fetch(`${cfg.serverUrl}/api/admin/newtake-pool/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.importToken}`,
      },
      body: JSON.stringify({
        refreshToken: captured.refreshToken,
        webid: captured.webid || '',
        ...(captured.fpRequestId ? { fpRequestId: captured.fpRequestId } : {}),
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) {
      showStatus(`Gagal (${r.status}): ${j.error || 'Unknown error'}`, 'error');
      sendBtn.disabled = false;
      return;
    }
    const verb = j.action === 'updated' ? 'Diperbarui' : 'Masuk Pool';
    showStatus(`✅ ${verb}! ID #${j.id} · status: ${j.status} · power: ${j.power}`, 'success');
    if (j.stats) {
      poolStats.textContent = `Pool Railway: ${j.stats.ready}/${j.stats.total} ready · ${j.stats.power} power`;
    }
  } catch (e) {
    showStatus(`Koneksi gagal: ${e?.message || e}`, 'error');
  } finally {
    sendBtn.disabled = false;
  }
});

init();
