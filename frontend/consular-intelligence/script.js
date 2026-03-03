/**
 * Consular Strategic Intelligence — Auth guard, live API, filters, map, tables
 */

(function () {
  const token = localStorage.getItem('visaintel_access_token');
  if (!token) {
    window.location.href = '/login-access/';
    return;
  }

  const apiBase = window.VISAINTEL_API_URL || '';
  let lastEmbassyStats = [];
  let lastRefusalTrends = null;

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

  const user = JSON.parse(localStorage.getItem('visaintel_user') || '{}');
  const nameEl = document.querySelector('.user-name');
  const avatarEl = document.querySelector('.user-profile .avatar');
  if (user.email && nameEl) {
    const displayName = user.name || user.email.split('@')[0].replace(/\./g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    nameEl.textContent = displayName;
  }
  if (avatarEl && (user.name || user.email)) {
    const initials = (user.name || user.email).split(/[\s@.]/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase();
    avatarEl.textContent = initials || 'U';
  }

  function getParams() {
    const country = document.getElementById('filterCountry')?.value;
    const visaType = document.getElementById('filterVisaType')?.value;
    const p = new URLSearchParams();
    if (country) p.set('country', country);
    if (visaType) p.set('visaType', visaType);
    return p;
  }

  async function fetchEmbassyStats() {
    const params = getParams();
    const res = await fetch(`${apiBase}/api/analytics/embassy-stats?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
    });
    if (!res.ok) return [];
    const data = await res.json();
    lastEmbassyStats = data || [];
    return lastEmbassyStats;
  }

  async function fetchRefusalTrends() {
    const params = getParams();
    params.set('days', '90');
    const res = await fetch(`${apiBase}/api/analytics/refusal-trends?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
    });
    if (!res.ok) return null;
    lastRefusalTrends = await res.json();
    return lastRefusalTrends;
  }

  async function fetchDashboardKpis() {
    const res = await fetch(`${apiBase}/api/analytics/dashboard-kpis`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
    });
    if (!res.ok) return null;
    return res.json();
  }

  function escapeHtml(s) {
    if (s == null || s === '') return '—';
    const div = document.createElement('div');
    div.textContent = String(s);
    return div.innerHTML;
  }

  function lngLatToXY(lng, lat) {
    return { x: ((lng + 180) / 360) * 960, y: ((90 - lat) / 180) * 500 };
  }

  async function loadEmbassyMarkers() {
    const stats = await fetchEmbassyStats();
    const g = document.querySelector('.consular-intel .embassy-markers');
    if (!g) return;
    g.innerHTML = '';
    (stats || []).filter((s) => s.lat != null && s.lng != null).forEach((s) => {
      const { x, y } = lngLatToXY(s.lng, s.lat);
      const r = Math.min(14, Math.max(6, Math.sqrt(s.caseCount) * 2));
      const fill = s.refusalRate > 50 ? '#dc2626' : s.refusalRate > 25 ? '#eab308' : '#3b82f6';
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', String(x));
      circle.setAttribute('cy', String(y));
      circle.setAttribute('r', String(r));
      circle.setAttribute('fill', fill);
      circle.setAttribute('opacity', '0.85');
      circle.setAttribute('title', `${s.embassy}: ${s.refusalRate.toFixed(1)}% refusal, ${s.caseCount} cases`);
      g.appendChild(circle);
    });
    renderEmbassyList(stats);
    renderMissionBenchmarking(stats);
  }

  function renderEmbassyList(stats) {
    const tbody = document.getElementById('embassyListBody');
    const countEl = document.getElementById('embassyCount');
    if (!tbody) return;
    if (countEl) countEl.textContent = stats?.length ? `(${stats.length})` : '';
    if (!stats?.length) {
      tbody.innerHTML = '<tr><td colspan="4">No embassy data. Submit cases with embassy location to see stats.</td></tr>';
      return;
    }
    tbody.innerHTML = stats.slice(0, 15).map((s) => {
      const approval = 100 - s.refusalRate;
      return `<tr>
        <td>${escapeHtml(s.embassy)}</td>
        <td>${escapeHtml(s.country)}</td>
        <td>${s.caseCount}</td>
        <td><span class="${s.refusalRate > 50 ? 'text-red' : s.refusalRate > 25 ? 'text-amber' : 'text-green'}">${s.refusalRate.toFixed(1)}%</span></td>
      </tr>`;
    }).join('');
  }

  function renderMissionBenchmarking(stats) {
    const container = document.getElementById('missionBenchmarking');
    if (!container) return;
    if (!stats?.length) {
      container.innerHTML = '<div class="mission-bar"><span class="mission-name">No embassy data yet</span></div>';
      return;
    }
    const withOutcomes = stats.filter((s) => (s.approvedCount || 0) + (s.refusedCount || 0) > 0);
    const byApproval = [...withOutcomes].sort((a, b) => (100 - b.refusalRate) - (100 - a.refusalRate));
    const top = byApproval[0];
    const bottom = byApproval[byApproval.length - 1];
    const avgApproval = withOutcomes.length
      ? withOutcomes.reduce((sum, s) => sum + (100 - s.refusalRate), 0) / withOutcomes.length
      : 0;
    container.innerHTML = `
      <div class="mission-bar">
        <span class="mission-name">${top ? escapeHtml(top.embassy) + ' (Best)' : '—'}</span>
        <div class="mission-bar-wrap"><span class="mission-fill high" style="width:${top ? (100 - top.refusalRate) : 0}%"></span></div>
        <span class="mission-pct">${top ? (100 - top.refusalRate).toFixed(1) + '% Approval' : '—'}</span>
      </div>
      <div class="mission-bar">
        <span class="mission-name">${bottom ? escapeHtml(bottom.embassy) + ' (Volatile)' : '—'}</span>
        <div class="mission-bar-wrap"><span class="mission-fill low" style="width:${bottom ? (100 - bottom.refusalRate) : 0}%"></span></div>
        <span class="mission-pct">${bottom ? (100 - bottom.refusalRate).toFixed(1) + '% Approval' : '—'}</span>
      </div>
      <div class="mission-bar">
        <span class="mission-name">Global Average</span>
        <div class="mission-bar-wrap"><span class="mission-fill avg" style="width:${avgApproval}%"></span></div>
        <span class="mission-pct">${avgApproval.toFixed(1)}% Approval</span>
      </div>
    `;
  }

  function formatTimeAgo(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const s = Math.floor((Date.now() - d) / 1000);
    if (s < 60) return 'Just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    if (s < 2592000) return `${Math.floor(s / 86400)}d ago`;
    return `${Math.floor(s / 2592000)}mo ago`;
  }

  function renderPolicyAlerts(kpis) {
    const list = document.getElementById('policyAlertsList');
    if (!list) return;
    const alerts = kpis?.recentAlerts || [];
    if (!alerts.length) {
      list.innerHTML = '<li class="alert-item"><span class="alert-region-time">No alerts</span><p class="alert-text">Run drift analysis to detect policy shifts. No drift alerts yet.</p></li>';
      return;
    }
    list.innerHTML = alerts.slice(0, 5).map((a) => {
      const tag = (a.severity || 'medium').toUpperCase();
      const time = formatTimeAgo(a.created_at);
      return `<li class="alert-item">
        <span class="alert-region-time">${escapeHtml(tag)}${time ? ' (' + time + ')' : ''}</span>
        <p class="alert-text">${escapeHtml(a.description || 'Alert')}</p>
      </li>`;
    }).join('');
  }

  function renderExecBoard(stats) {
    const recEl = document.getElementById('execRecommended');
    const avoidEl = document.getElementById('execAvoid');
    const swapEl = document.getElementById('execSwap');
    if (!recEl || !avoidEl || !swapEl) return;

    const withOutcomes = (stats || []).filter((s) => (s.approvedCount || 0) + (s.refusedCount || 0) > 0);
    const byApproval = [...withOutcomes].sort((a, b) => (100 - b.refusalRate) - (100 - a.refusalRate));
    const top = byApproval[0];
    const bottom = byApproval[byApproval.length - 1];
    const second = byApproval[1];

    if (!top) {
      recEl.innerHTML = '<span class="exec-label">Recommended Corridor</span><p class="exec-desc">No embassy data. Submit cases with outcomes to see recommendations.</p>';
      avoidEl.innerHTML = '<span class="exec-label">Alert: Avoid Corridor</span><p class="exec-desc">No data yet.</p>';
      swapEl.innerHTML = '<span class="exec-label">Mission Swap Advice</span><p class="exec-desc">No data yet.</p>';
      return;
    }

    const topApproval = 100 - top.refusalRate;
    recEl.innerHTML = `
      <span class="exec-label">Recommended Corridor</span>
      <div class="exec-route-row">
        <span class="exec-route">${escapeHtml(top.embassy)} → ${escapeHtml(top.country)}</span>
        <span class="exec-approval">${topApproval.toFixed(0)}%</span>
        <span class="exec-trend-icon up">↗</span>
      </div>
      <p class="exec-desc">High approval density. Redirect traffic to ${escapeHtml(top.embassy)} for efficiency.</p>
    `;

    if (bottom && bottom !== top) {
      const drop = (100 - bottom.refusalRate) - topApproval;
      avoidEl.innerHTML = `
        <span class="exec-label">Alert: Avoid Corridor</span>
        <div class="exec-route-row">
          <span class="exec-route">${escapeHtml(bottom.embassy)} → ${escapeHtml(bottom.country)}</span>
          <span class="exec-drop">${bottom.refusalRate.toFixed(0)}% REFUSAL</span>
          <span class="exec-warning-icon">⚠</span>
        </div>
        <p class="exec-desc">High refusal rate (${bottom.refusalRate.toFixed(1)}%). Consider alternative missions.</p>
      `;
    } else {
      avoidEl.innerHTML = '<span class="exec-label">Alert: Avoid Corridor</span><p class="exec-desc">No volatile corridors detected.</p>';
    }

    if (second && second !== top && second !== bottom) {
      const gain = (100 - top.refusalRate) - (100 - second.refusalRate);
      swapEl.innerHTML = `
        <span class="exec-label">Mission Swap Advice</span>
        <div class="exec-route-row">
          <span class="exec-route">${escapeHtml(top.embassy)} OVER ${escapeHtml(second.embassy)}</span>
          <span class="exec-swap-icon">⇄</span>
        </div>
        <p class="exec-desc">${escapeHtml(top.embassy)} has ${gain.toFixed(0)}% higher approval. Advise redirection.</p>
      `;
    } else {
      swapEl.innerHTML = `
        <span class="exec-label">Mission Swap Advice</span>
        <div class="exec-route-row">
          <span class="exec-route">USE ${escapeHtml(top.embassy)}</span>
          <span class="exec-swap-icon">⇄</span>
        </div>
        <p class="exec-desc">Best-performing mission in current filter. No swap needed.</p>
      `;
    }
  }

  function renderVisaCategory(trends) {
    const tbody = document.getElementById('visaCategoryBody');
    if (!tbody) return;
    const byVisa = trends?.byVisaType || [];
    if (!byVisa.length) {
      tbody.innerHTML = '<tr><td colspan="5">No visa data. Log outcomes to see trends.</td></tr>';
      return;
    }
    tbody.innerHTML = byVisa.slice(0, 6).map((v) => {
      const approval = 100 - v.refusalRate;
      const dotClass = v.refusalRate > 50 ? 'red' : v.refusalRate > 25 ? 'orange' : 'yellow';
      const status = v.refusalRate > 50 ? 'volatile' : v.refusalRate > 25 ? 'watch' : 'stable';
      const riskPct = v.refusalRate;
      return `<tr>
        <td><span class="cat-dot ${dotClass}"></span> ${escapeHtml(v.visaType)}</td>
        <td>${v.count}</td>
        <td><span class="trend ${approval >= 70 ? 'up' : approval >= 50 ? 'flat' : 'down'}">${approval.toFixed(1)}%</span></td>
        <td><span class="status-badge ${status}">${status.toUpperCase()}</span></td>
        <td><div class="risk-bar"><span class="fill ${riskPct > 50 ? 'high' : riskPct > 25 ? 'med' : 'low'}" style="width:${riskPct}%"></span></div></td>
      </tr>`;
    }).join('');
  }

  async function loadAll() {
    const [stats, trends, kpis] = await Promise.all([
      fetchEmbassyStats(),
      fetchRefusalTrends(),
      fetchDashboardKpis(),
    ]);
    lastEmbassyStats = stats || [];
    lastRefusalTrends = trends;

    renderPolicyAlerts(kpis);

    const g = document.querySelector('.consular-intel .embassy-markers');
    if (g) {
      g.innerHTML = '';
      (stats || []).filter((s) => s.lat != null && s.lng != null).forEach((s) => {
        const { x, y } = lngLatToXY(s.lng, s.lat);
        const r = Math.min(14, Math.max(6, Math.sqrt(s.caseCount) * 2));
        const fill = s.refusalRate > 50 ? '#dc2626' : s.refusalRate > 25 ? '#eab308' : '#3b82f6';
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', String(x));
        circle.setAttribute('cy', String(y));
        circle.setAttribute('r', String(r));
        circle.setAttribute('fill', fill);
        circle.setAttribute('opacity', '0.85');
        circle.setAttribute('title', `${s.embassy}: ${s.refusalRate.toFixed(1)}% refusal, ${s.caseCount} cases`);
        g.appendChild(circle);
      });
    }

    renderEmbassyList(stats);
    renderMissionBenchmarking(stats);
    renderExecBoard(stats);
    renderVisaCategory(trends);
    updateLastUpdate();
  }

  function updateLastUpdate() {
    const el = document.getElementById('lastUpdateTime');
    if (el) el.textContent = new Date().toISOString().slice(11, 16) + ' UTC';
  }

  document.getElementById('filterCountry')?.addEventListener('change', loadAll);
  document.getElementById('filterVisaType')?.addEventListener('change', loadAll);
  document.querySelector('.btn-run')?.addEventListener('click', loadAll);

  document.getElementById('btnExportReport')?.addEventListener('click', () => {
    const stats = lastEmbassyStats;
    if (!stats?.length) {
      alert('No data to export. Run analysis first.');
      return;
    }
    const csv = [
      ['Embassy', 'Country', 'Cases', 'Approved', 'Refused', 'Refusal %'].join(','),
      ...stats.map((s) => [s.embassy, s.country, s.caseCount, s.approvedCount, s.refusedCount, s.refusalRate.toFixed(1)].join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `consular-intel-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  loadAll();
  setInterval(loadAll, 60000);

  const LIVE_UPDATE_INTERVAL_MS = 30000;
  setInterval(updateLastUpdate, LIVE_UPDATE_INTERVAL_MS);
})();
