/**
 * Access Control Terminal — Auth guard, link generation & registry
 */

(function () {
  if (!localStorage.getItem('visaintel_access_token')) {
    window.location.href = '/login-access/';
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
        } catch (_) { /* fall through to redirect */ }
      }
      if (res.status === 401) {
        redirectToLogin();
        throw new Error('Session expired. Please log in again.');
      }
    }

    return res;
  }

  const TOKEN_STORAGE_KEY = 'visaintel_access_link_tokens';

  let lastGeneratedToken = null;
  let lastGeneratedShortlink = null;
  let linksCache = [];

  function loadTokenCache() {
    try {
      const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!raw) return {};
      const stored = JSON.parse(raw);
      const now = Date.now();
      const cleaned = {};
      for (const [id, entry] of Object.entries(stored)) {
        if (entry && entry.token && entry.expiresAt && new Date(entry.expiresAt) > now) {
          cleaned[id] = entry;
        }
      }
      if (Object.keys(cleaned).length !== Object.keys(stored).length) {
        localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(cleaned));
      }
      return cleaned;
    } catch (_) {
      return {};
    }
  }

  function saveTokenToStorage(linkId, token, expiresAt) {
    const stored = loadTokenCache();
    stored[linkId] = { token, expiresAt };
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(stored));
  }

  function removeTokenFromStorage(linkId) {
    const stored = loadTokenCache();
    delete stored[linkId];
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(stored));
  }

  function clearAllTokensFromStorage() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }

  function buildShortlinkUrl(token, expiresAt, country, visaType) {
    const base = window.location.origin + '/access-cust/';
    const params = new URLSearchParams({ token, expires: expiresAt });
    if (country) params.set('country', country);
    if (visaType) params.set('visaType', visaType);
    return `${base}?${params.toString()}`;
  }

  // Populate country + visa type from shared config; filter visa types by selected country
  function initDestinationSelects() {
    const cfg = window.VISAINTEL_DESTINATIONS;
    if (!cfg) return;
    const countrySelect = document.getElementById('linkCountry');
    const visaSelect = document.getElementById('linkVisaType');
    if (!countrySelect || !visaSelect) return;

    countrySelect.innerHTML = '<option value="">Select country</option>' +
      cfg.getCountries().map((c) => `<option value="${c.code}">${c.name}</option>`).join('');

    function updateVisaTypes() {
      const code = countrySelect.value?.trim();
      visaSelect.innerHTML = '<option value="">Select visa type</option>';
      if (!code) {
        visaSelect.options[0].text = 'Select country first';
        return;
      }
      visaSelect.options[0].text = 'Select visa type';
      cfg.getVisaTypesForCountry(code).forEach((v) => {
        const opt = document.createElement('option');
        opt.value = v.value;
        opt.textContent = v.label;
        visaSelect.appendChild(opt);
      });
    }

    countrySelect.addEventListener('change', updateVisaTypes);
    updateVisaTypes();
  }
  initDestinationSelects();

  function showToast(msg, isError) {
    const existing = document.getElementById('access-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.id = 'access-toast';
    toast.style.cssText = 'position:fixed;bottom:20px;right:20px;padding:12px 20px;border-radius:8px;background:' + (isError ? '#dc2626' : '#0f172a') + ';color:#fff;font-size:14px;z-index:9999;box-shadow:0 4px 12px rgba(0,0,0,0.2);';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }

  // Load registry on page load
  async function loadRegistry() {
    const tbody = document.querySelector('.registry-table tbody');
    if (!tbody) return;
    try {
      const res = await fetchWithAuth(`${apiBase}/api/access-links`);
      if (!res.ok) throw new Error('Failed to load links');
      const data = await res.json();
      linksCache = data.links || [];
      renderRegistry(tbody, linksCache);
    } catch (err) {
      if (err.message && err.message.includes('Session expired')) return;
      tbody.innerHTML = `<tr><td colspan="5" class="registry-error">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  function formatExpires(expiresAt) {
    const diff = new Date(expiresAt) - new Date();
    if (diff <= 0) return { text: 'Expired', cls: 'danger' };
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return { text: `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`, cls: diff < 3600000 ? 'danger' : diff < 86400000 ? 'warning' : '' };
  }

  function escapeHtml(s) {
    if (!s) return '';
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function renderRegistry(tbody, links) {
    if (!links || links.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="registry-empty">No active links</td></tr>';
      return;
    }
    const tokenCache = loadTokenCache();
    tbody.innerHTML = links.map((link) => {
      const cached = tokenCache[link.id];
      const tokenVal = link.token || cached?.token || '';
      const expiresVal = link.expiresAt || cached?.expiresAt || '';
      const exp = formatExpires(link.expiresAt);
      const statusCls = link.status === 'revoked' ? 'revoked' : link.status === 'expired' ? 'expiring' : 'active';
      const statusText = link.status === 'revoked' ? 'Revoked' : link.status === 'expired' ? 'Expired' : 'Active';
      const sid = link.id.replace(/-/g, '').slice(0, 6);
      const authId = sid.slice(0, 3) + '-' + sid.slice(3, 6).toUpperCase();
      const hasToken = !!tokenVal;
      return `
        <tr data-id="${link.id}" data-token="${escapeHtml(tokenVal)}" data-expires="${escapeHtml(expiresVal)}" data-country="${escapeHtml(link.country || '')}" data-visatype="${escapeHtml(link.visaType || '')}">
          <td><span class="recipient-name">${escapeHtml(link.recipientName)}</span><span class="auth-id">auth_id: ${authId}</span></td>
          <td class="token">${escapeHtml(link.tokenPreview || link.token || '—')}</td>
          <td class="expires ${exp.cls}">${exp.text}</td>
          <td><span class="status-badge ${statusCls}"><span class="dot"></span>${statusText}</span></td>
          <td class="actions">
            <button class="action-btn copy-url-btn" title="Copy full URL" ${!hasToken ? 'disabled' : ''}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg> URL</button>
            <button class="action-btn copy-token-btn" title="Copy token only" ${!hasToken ? 'disabled' : ''}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Token</button>
            <button class="action-btn revoke-btn" title="Revoke"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.copy-url-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = btn.closest('tr');
        const tokenVal = row?.dataset?.token;
        const expiresVal = row?.dataset?.expires;
        const countryVal = row?.dataset?.country || '';
        const visaVal = row?.dataset?.visatype || '';
        if (tokenVal) {
          const fullUrl = buildShortlinkUrl(tokenVal, expiresVal || '', countryVal, visaVal);
          navigator.clipboard.writeText(fullUrl).then(() => showToast('Full URL copied to clipboard'));
        } else {
          showToast('URL not available. Link was created before this update.', true);
        }
      });
    });

    tbody.querySelectorAll('.copy-token-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = btn.closest('tr');
        const tokenVal = row?.dataset?.token;
        if (tokenVal) {
          navigator.clipboard.writeText(tokenVal).then(() => showToast('Token copied to clipboard'));
        } else {
          showToast('Token not available. Link was created before this update.', true);
        }
      });
    });

    tbody.querySelectorAll('.revoke-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = btn.closest('tr');
        const id = row?.dataset?.id;
        if (!id) return;
        if (!confirm('Revoke this access link?')) return;
        try {
          const res = await fetchWithAuth(`${apiBase}/api/access-links/${id}/revoke`, { method: 'POST' });
          if (!res.ok) throw new Error('Revoke failed');
          removeTokenFromStorage(id);
          showToast('Link revoked');
          loadRegistry();
        } catch (err) {
          showToast(err.message || 'Failed to revoke', true);
        }
      });
    });
  }

  // Generate Secure Access Link
  const btnGenerate = document.querySelector('.generate-card .btn-primary, .btn-primary');
  if (btnGenerate) {
    btnGenerate.addEventListener('click', async () => {
      const recipient = (document.getElementById('recipientName') || document.querySelector('.generate-card .form-input'))?.value?.trim();
      const country = document.getElementById('linkCountry')?.value?.trim() || '';
      const visaType = document.getElementById('linkVisaType')?.value?.trim() || '';
      const expirationSelect = document.querySelector('.generate-card .expiration-hours, .expiration-hours');
      const expiresInHours = parseInt(expirationSelect?.value || '168', 10);

      if (!recipient) {
        showToast('Please enter a recipient name', true);
        return;
      }

      btnGenerate.disabled = true;
      try {
        const res = await fetchWithAuth(`${apiBase}/api/access-links/generate`, {
          method: 'POST',
          body: JSON.stringify({
            recipientName: recipient,
            expiresInHours,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);

        lastGeneratedToken = data.token;
        const fullToken = data.token;
        const newExpiresAt = data.expiresAt || new Date(Date.now() + (data.expiresIn || expiresInHours) * 3600000).toISOString();
        lastGeneratedShortlink = buildShortlinkUrl(fullToken, newExpiresAt, country, visaType);
        const preview = fullToken ? `auth_lnk_${fullToken.slice(9, 13)}...${fullToken.slice(-4)}` : '—';
        const newLink = {
          id: data.id,
          recipientName: recipient,
          token: fullToken,
          tokenPreview: preview,
          expiresAt: newExpiresAt,
          status: 'active',
          country,
          visaType,
        };
        saveTokenToStorage(newLink.id, fullToken, newExpiresAt);

        const tbody = document.querySelector('.registry-table tbody');
        const emptyRow = tbody?.querySelector('.registry-empty, .registry-error');
        if (emptyRow) emptyRow.remove();
        const firstRow = tbody?.querySelector('tr');
        const exp = formatExpires(newLink.expiresAt);
        const shortId = newLink.id.replace(/-/g, '').slice(0, 6);
        const authId = shortId.slice(0, 3) + '-' + shortId.slice(3, 6).toUpperCase();
        const tr = document.createElement('tr');
        tr.dataset.id = newLink.id;
        tr.dataset.token = newLink.token || '';
        tr.dataset.country = newLink.country || '';
        tr.dataset.visatype = newLink.visaType || '';
        tr.innerHTML = `
          <td><span class="recipient-name">${escapeHtml(newLink.recipientName)}</span><span class="auth-id">auth_id: ${authId}</span></td>
          <td class="token">${escapeHtml(newLink.tokenPreview)}</td>
          <td class="expires ${exp.cls}">${exp.text}</td>
          <td><span class="status-badge active"><span class="dot"></span>Active</span></td>
          <td class="actions">
            <button class="action-btn copy-url-btn" title="Copy full URL"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg> URL</button>
            <button class="action-btn copy-token-btn" title="Copy token only"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Token</button>
            <button class="action-btn revoke-btn" title="Revoke"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
          </td>
        `;
        tr.querySelector('.copy-url-btn')?.addEventListener('click', () => {
          const url = buildShortlinkUrl(newLink.token, newLink.expiresAt, newLink.country, newLink.visaType);
          if (url) navigator.clipboard.writeText(url).then(() => showToast('Full URL copied to clipboard'));
        });
        tr.querySelector('.copy-token-btn')?.addEventListener('click', () => {
          if (newLink.token) navigator.clipboard.writeText(newLink.token).then(() => showToast('Token copied to clipboard'));
        });
        tr.querySelector('.revoke-btn')?.addEventListener('click', async () => {
          if (!confirm('Revoke this access link?')) return;
          try {
            const r = await fetchWithAuth(`${apiBase}/api/access-links/${newLink.id}/revoke`, { method: 'POST' });
            if (!r.ok) throw new Error('Revoke failed');
            removeTokenFromStorage(newLink.id);
            tr.remove();
            loadRegistry();
          } catch (e) { showToast(e.message, true); }
        });
        tbody?.insertBefore(tr, firstRow);

        (document.getElementById('recipientName') || document.querySelector('.generate-card .form-input'))?.value && ((document.getElementById('recipientName') || document.querySelector('.generate-card .form-input')).value = '');
        showToast('Secure access link generated');
      } catch (err) {
        showToast(err.message || 'Failed to generate link', true);
      } finally {
        btnGenerate.disabled = false;
      }
    });
  }

  // Issue via Multi-Channel — Email, WhatsApp, Telegram
  const btnMultiChannel = document.getElementById('btnMultiChannel');
  const multiChannelDropdown = document.getElementById('multiChannelDropdown');

  function shareViaChannel(channel, shortlink) {
    const message = `Secure access link (opens session with countdown):\n${shortlink}\n\nDo not share.`;
    navigator.clipboard.writeText(shortlink).then(() => showToast('Shortlink copied to clipboard'));
    if (channel === 'email') {
      const body = `Secure access link (opens session with countdown):\n${shortlink}\n\nDo not share.`;
      window.location.href = `mailto:?subject=Visaintel Access Link&body=${encodeURIComponent(body)}`;
    } else if (channel === 'whatsapp') {
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    } else if (channel === 'telegram') {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(shortlink)}&text=${encodeURIComponent('Visaintel Access Link – Do not share.')}`, '_blank', 'noopener,noreferrer');
    }
  }

  btnMultiChannel?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!lastGeneratedShortlink) {
      showToast('Generate a link first', true);
      return;
    }
    const isOpen = !multiChannelDropdown?.hidden;
    if (multiChannelDropdown) multiChannelDropdown.hidden = isOpen;
    btnMultiChannel?.setAttribute('aria-expanded', String(!isOpen));
  });

  document.addEventListener('click', () => {
    if (multiChannelDropdown && !multiChannelDropdown.hidden) {
      multiChannelDropdown.hidden = true;
      btnMultiChannel?.setAttribute('aria-expanded', 'false');
    }
  });

  multiChannelDropdown?.addEventListener('click', (e) => {
    const opt = e.target.closest('.channel-opt');
    if (!opt || !lastGeneratedShortlink) return;
    e.stopPropagation();
    shareViaChannel(opt.dataset.channel, lastGeneratedShortlink);
    multiChannelDropdown.hidden = true;
    btnMultiChannel?.setAttribute('aria-expanded', 'false');
  });

  // Export Logs
  document.querySelector('.btn-outline')?.addEventListener('click', async () => {
    try {
      const res = await fetchWithAuth(`${apiBase}/api/access-links?limit=100`);
      if (!res.ok) throw new Error('Failed to load links');
      const data = await res.json();
      const links = data.links || [];
      const csv = ['Recipient,Token Preview,Expires At,Status,Created At'].concat(
        links.map((l) => `"${(l.recipientName || '').replace(/"/g, '""')}","${l.tokenPreview || ''}","${l.expiresAt || ''}","${l.status || ''}","${l.createdAt || ''}"`)
      ).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `access-links-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      showToast('Export downloaded');
    } catch (err) {
      showToast(err.message || 'Export failed', true);
    }
  });

  // Revoke All
  document.querySelector('.btn-danger')?.addEventListener('click', async () => {
    if (!confirm('Revoke ALL active access links? This cannot be undone.')) return;
    try {
      const res = await fetchWithAuth(`${apiBase}/api/access-links/revoke-all`, { method: 'POST' });
      if (!res.ok) throw new Error('Revoke failed');
      clearAllTokensFromStorage();
      const data = await res.json();
      showToast(`${data.revoked ?? 0} links revoked`);
      loadRegistry();
    } catch (err) {
      showToast(err.message || 'Revoke failed', true);
    }
  });

  loadRegistry();
})();
