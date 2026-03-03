/**
 * API & Model Configuration — Admin only: add OpenAI key, then train AI
 */

(function () {
  const token = localStorage.getItem('visaintel_access_token');
  if (!token) {
    window.location.href = '/login-access/';
    return;
  }
  const user = JSON.parse(localStorage.getItem('visaintel_user') || '{}');
  if (user.role !== 'admin') {
    window.location.href = '/dashboard-staff/?msg=Admin+only%3A+Add+API+keys+here';
    return;
  }

  const logoutLink = document.getElementById('logoutLink');
  if (logoutLink) {
    logoutLink.addEventListener('click', (e) => {
      e.preventDefault();
      localStorage.removeItem('visaintel_access_token');
      localStorage.removeItem('visaintel_refresh_token');
      localStorage.removeItem('visaintel_user');
      window.location.href = '/login-access/';
    });
  }

  const apiBase = window.VISAINTEL_API_URL || '';

  function authHeaders() {
    const t = localStorage.getItem('visaintel_access_token');
    return {
      'Content-Type': 'application/json',
      'Authorization': t ? `Bearer ${t}` : '',
    };
  }

  function redirectToLogin() {
    localStorage.removeItem('visaintel_access_token');
    localStorage.removeItem('visaintel_refresh_token');
    localStorage.removeItem('visaintel_user');
    window.location.href = '/login-access/';
  }

  async function fetchWithAuth(url, options = {}) {
    let res = await fetch(url, { ...options, headers: authHeaders() });
    if (res.status === 401) {
      const refreshToken = localStorage.getItem('visaintel_refresh_token');
      if (refreshToken) {
        try {
          const r = await fetch(`${apiBase}/api/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
          });
          const data = await r.json().catch(() => ({}));
          if (r.ok && data.accessToken) {
            localStorage.setItem('visaintel_access_token', data.accessToken);
            res = await fetch(url, { ...options, headers: authHeaders() });
          }
        } catch (_) { /* fall through */ }
      }
      if (res.status === 401) {
        redirectToLogin();
        throw new Error('Session expired.');
      }
    }
    return res;
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    const now = new Date();
    const diff = (now - d) / 60000;
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${Math.floor(diff)} mins ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)} hours ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function renderKeys(keys) {
    const tbody = document.getElementById('apiKeysBody');
    const emptyRow = document.getElementById('apiKeysEmpty');
    if (!tbody) return;

    emptyRow.remove();
    tbody.querySelectorAll('tr[data-key-id]').forEach(r => r.remove());

    if (keys.length === 0) {
      const tr = document.createElement('tr');
      tr.className = 'empty-row';
      tr.innerHTML = '<td colspan="6">No API keys yet. Click "+ Create New Key" to add an OpenAI API key.</td>';
      tbody.appendChild(tr);
      return;
    }

    keys.forEach((k) => {
      const tr = document.createElement('tr');
      tr.dataset.keyId = k.id;
      tr.innerHTML = `
        <td class="key-name">${escapeHtml(k.name)}</td>
        <td>${escapeHtml(k.provider)}</td>
        <td><code>${escapeHtml(k.keyPreview)}</code></td>
        <td>${formatDate(k.createdAt)}</td>
        <td>${formatDate(k.lastUsedAt)}</td>
        <td><a href="#" class="link-revoke" data-id="${escapeHtml(k.id)}">Revoke</a></td>
      `;
      tbody.appendChild(tr);
    });
  }

  function escapeHtml(s) {
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  async function loadKeys() {
    const tbody = document.getElementById('apiKeysBody');
    const emptyRow = document.getElementById('apiKeysEmpty');
    if (emptyRow) emptyRow.textContent = 'Loading API keys…';

    try {
      const res = await fetchWithAuth(`${apiBase}/api/admin/api-keys`);
      if (res.status === 403) {
        if (emptyRow) emptyRow.textContent = 'Admin only. You need admin role to manage API keys.';
        document.getElementById('btnCreateKey')?.setAttribute('hidden', '');
        return;
      }
      if (!res.ok) throw new Error('Failed to load keys');
      const data = await res.json();
      renderKeys(data.keys || []);
    } catch (e) {
      if (emptyRow) emptyRow.textContent = 'Failed to load API keys. ' + (e.message || '');
    }
  }

  const modal = document.getElementById('addKeyModal');
  const form = document.getElementById('addKeyForm');

  function showModal() {
    if (modal) {
      modal.hidden = false;
      document.getElementById('keyValue')?.focus();
    }
  }

  function hideModal() {
    if (modal) modal.hidden = true;
    form?.reset();
    document.getElementById('keyName').value = 'OpenAI API Key';
  }

  document.getElementById('btnCreateKey')?.addEventListener('click', (e) => {
    e.preventDefault();
    showModal();
  });

  document.getElementById('modalClose')?.addEventListener('click', hideModal);
  document.getElementById('modalCancel')?.addEventListener('click', hideModal);

  modal?.addEventListener('click', (e) => {
    if (e.target === modal) hideModal();
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('keyName')?.value?.trim() || 'OpenAI API Key';
    const key = document.getElementById('keyValue')?.value?.trim();
    if (!key) {
      alert('Please enter the API key.');
      return;
    }

    const btn = document.getElementById('modalSubmit');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Adding…';
    }

    try {
      const res = await fetchWithAuth(`${apiBase}/api/admin/api-keys`, {
        method: 'POST',
        body: JSON.stringify({ name, provider: 'openai', key }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        alert('Admin only. You need admin role to add API keys.');
        return;
      }
      if (!res.ok) {
        alert(data.message || 'Failed to add key.');
        return;
      }
      hideModal();
      loadKeys();
      alert(data.message || 'API key added.');
    } catch (err) {
      alert('Failed to add key. ' + (err.message || ''));
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Add Key';
      }
    }
  });

  document.getElementById('apiKeysBody')?.addEventListener('click', async (e) => {
    const revoke = e.target.closest('.link-revoke');
    if (!revoke) return;
    e.preventDefault();
    const id = revoke.dataset.id;
    if (!id || !confirm('Revoke this API key? It will stop working immediately.')) return;

    try {
      const res = await fetchWithAuth(`${apiBase}/api/admin/api-keys/${id}`, { method: 'DELETE' });
      if (res.status === 403) {
        alert('Admin only.');
        return;
      }
      if (res.ok) loadKeys();
      else alert('Failed to revoke.');
    } catch (err) {
      alert('Failed to revoke. ' + (err.message || ''));
    }
  });

  // Slider value display
  document.querySelectorAll('.slider').forEach((slider) => {
    const updateDisplay = () => {
      const label = slider.closest('.form-group')?.querySelector('label');
      const display = label?.querySelector('.value-display');
      if (display) display.textContent = parseFloat(slider.value).toFixed(2);
    };
    slider.addEventListener('input', updateDisplay);
    updateDisplay();
  });

  // Copy URL
  document.querySelector('.btn-copy-webhook')?.addEventListener('click', () => {
    const input = document.getElementById('webhookUrl');
    if (input?.value) {
      navigator.clipboard?.writeText(input.value);
      alert('URL copied to clipboard.');
    }
  });

  // Export Config
  document.getElementById('btnExportConfig')?.addEventListener('click', async () => {
    try {
      const res = await fetchWithAuth(`${apiBase}/api/admin/config/export`);
      if (res.status === 403) {
        alert('Admin only. You need admin role to export config.');
        return;
      }
      if (!res.ok) throw new Error('Export failed');
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `visaintel-config-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (err) {
      alert('Export failed. ' + (err.message || ''));
    }
  });

  // Save All Changes
  async function loadConfig() {
    try {
      const res = await fetchWithAuth(`${apiBase}/api/admin/config`);
      if (res.status === 403) return;
      if (!res.ok) return;
      const cfg = await res.json();
      const url = document.getElementById('webhookUrl');
      const sens = document.getElementById('sensitivityThreshold');
      const temp = document.getElementById('intelligenceTemp');
      if (cfg.webhookUrl && url) url.value = cfg.webhookUrl;
      if (cfg.sensitivityThreshold != null && sens) sens.value = cfg.sensitivityThreshold;
      if (cfg.intelligenceTemp != null && temp) temp.value = cfg.intelligenceTemp;
      sens?.closest('.form-group')?.querySelector('.value-display');
      sens?.dispatchEvent(new Event('input'));
      temp?.dispatchEvent(new Event('input'));
      // SMTP
      const smtpHost = document.getElementById('smtpHost');
      const smtpPort = document.getElementById('smtpPort');
      const smtpSecure = document.getElementById('smtpSecure');
      const smtpUser = document.getElementById('smtpUser');
      const smtpFrom = document.getElementById('smtpFrom');
      const smtpFromName = document.getElementById('smtpFromName');
      if (cfg.smtp_host && smtpHost) smtpHost.value = cfg.smtp_host;
      if (cfg.smtp_port != null && smtpPort) smtpPort.value = cfg.smtp_port;
      if (smtpSecure) smtpSecure.checked = cfg.smtp_secure === true || cfg.smtp_secure === 'true';
      if (cfg.smtp_user && smtpUser) smtpUser.value = cfg.smtp_user;
      if (cfg.smtp_from && smtpFrom) smtpFrom.value = cfg.smtp_from;
      if (cfg.smtp_from_name && smtpFromName) smtpFromName.value = cfg.smtp_from_name;
    } catch (_) {}
  }

  document.getElementById('btnSaveConfig')?.addEventListener('click', async () => {
    try {
      const smtpPass = document.getElementById('smtpPass')?.value?.trim();
      const cfg = {
        webhookUrl: document.getElementById('webhookUrl')?.value?.trim() || '',
        sensitivityThreshold: parseFloat(document.getElementById('sensitivityThreshold')?.value) ?? 0.82,
        intelligenceTemp: parseFloat(document.getElementById('intelligenceTemp')?.value) ?? 0.4,
        smtp_host: document.getElementById('smtpHost')?.value?.trim() || '',
        smtp_port: parseInt(document.getElementById('smtpPort')?.value, 10) || 587,
        smtp_secure: document.getElementById('smtpSecure')?.checked ?? false,
        smtp_user: document.getElementById('smtpUser')?.value?.trim() || '',
        smtp_from: document.getElementById('smtpFrom')?.value?.trim() || 'noreply@visaintel.local',
        smtp_from_name: document.getElementById('smtpFromName')?.value?.trim() || 'Visaintel Risk Intelligence',
      };
      if (smtpPass) cfg.smtp_pass = smtpPass;
      const res = await fetchWithAuth(`${apiBase}/api/admin/config`, {
        method: 'POST',
        body: JSON.stringify(cfg),
      });
      if (res.status === 403) {
        alert('Admin only. You need admin role to save config.');
        return;
      }
      if (!res.ok) throw new Error('Save failed');
      const data = await res.json().catch(() => ({}));
      alert(data.message || 'All changes saved.');
    } catch (err) {
      alert('Save failed. ' + (err.message || ''));
    }
  });

  // Test Event
  document.getElementById('btnTestEvent')?.addEventListener('click', async () => {
    const url = document.getElementById('webhookUrl')?.value?.trim();
    if (!url || !url.startsWith('http')) {
      alert('Enter a valid webhook URL first.');
      return;
    }
    try {
      const res = await fetchWithAuth(`${apiBase}/api/admin/webhook/test`, {
        method: 'POST',
        body: JSON.stringify({ url }),
      });
      if (res.status === 403) {
        alert('Admin only.');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) alert(data.message || 'Test event sent.');
      else alert(data.message || 'Test failed.');
    } catch (err) {
      alert('Test failed. ' + (err.message || ''));
    }
  });

  // Rotate Secret
  document.getElementById('btnRotateSecret')?.addEventListener('click', async () => {
    if (!confirm('Generate a new webhook secret? The old one will stop working.')) return;
    try {
      const res = await fetchWithAuth(`${apiBase}/api/admin/webhook/rotate-secret`, { method: 'POST' });
      if (res.status === 403) {
        alert('Admin only.');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        alert((data.message || 'Secret rotated.') + (data.secret ? `\n\nNew secret: ${data.secret}` : ''));
      } else {
        alert(data.message || 'Failed.');
      }
    } catch (err) {
      alert('Failed. ' + (err.message || ''));
    }
  });

  loadConfig();
  loadKeys();
})();
