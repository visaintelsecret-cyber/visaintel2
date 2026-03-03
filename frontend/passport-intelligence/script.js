/**
 * Passport Intelligence — Global Mobility Command
 * Passport filter wired to API; map and table update on change
 */

(function () {
  const token = localStorage.getItem('visaintel_access_token');
  if (!token) {
    window.location.href = '/login-access/';
    return;
  }

  const apiBase = window.VISAINTEL_API_URL || '';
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

  // Country code -> [lat, lng] for map
  const COORDS = {
    DEU: [52.52, 13.405], GBR: [51.5074, -0.1278], USA: [38.9, -77.04], NGA: [6.45, 3.39],
    IND: [28.61, 77.21], CHN: [39.9, 116.41], FRA: [48.86, 2.35], CAN: [45.42, -75.7],
    AUS: [-35.28, 149.13], JPN: [35.69, 139.69], BRA: [-15.78, -47.88], MEX: [19.43, -99.13],
    PAK: [33.72, 73.06], BGD: [23.81, 90.41], KEN: [-1.29, 36.82], ZAF: [-25.75, 28.23],
    GHA: [5.6, -0.19], EGY: [30.04, 31.24], PHL: [14.6, 120.98], VNM: [21.03, 105.85],
    ETH: [9.03, 38.75], IRL: [53.35, -6.26], NLD: [52.37, 4.9], ESP: [40.42, -3.7],
    ITA: [41.9, 12.5], CHE: [47.38, 8.54], KOR: [37.57, 126.98], SGP: [1.29, 103.85],
    ARE: [25.2, 55.27], EST: [59.44, 24.75], JPN: [35.69, 139.69], EU: [50.85, 4.35],
  };

  const FLAGS = { DEU: '🇩🇪', GBR: '🇬🇧', USA: '🇺🇸', NGA: '🇳🇬', IND: '🇮🇳', CHN: '🇨🇳', FRA: '🇫🇷', CAN: '🇨🇦', AUS: '🇦🇺', JPN: '🇯🇵', ARE: '🇦🇪', KOR: '🇰🇷', CHE: '🇨🇭', EST: '🇪🇪', EU: '🇪🇺' };

  let corridorMapInstance = null;
  let currentCorridors = [];

  function getOriginCoords(code) {
    return COORDS[code] || COORDS.DEU;
  }
  function getDestCoords(name, code) {
    return COORDS[code] || COORDS[name?.slice(0, 3)?.toUpperCase()] || [20, 0];
  }

  async function fetchCorridors(nationality) {
    const params = new URLSearchParams();
    if (nationality) params.set('nationality', nationality);
    const res = await fetch(`${apiBase}/api/analytics/passport-corridors?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data || [];
  }

  function escapeHtml(s) {
    if (s == null || s === '') return '—';
    const div = document.createElement('div');
    div.textContent = String(s);
    return div.innerHTML;
  }

  function renderOpportunityTable(corridors) {
    const tbody = document.querySelector('.opportunity-table tbody');
    if (!tbody) return;
    if (corridors.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5">No corridor data for this passport. Submit cases and log outcomes to see trends.</td></tr>';
      return;
    }
    tbody.innerHTML = corridors.slice(0, 6).map((c) => {
      const flag = FLAGS[c.destinationCode] || '🌍';
      const trend = c.successRate >= 70 ? 'up' : c.successRate >= 50 ? 'stable' : 'down';
      const barClass = c.successRate >= 70 ? 'high' : c.successRate >= 50 ? 'mid' : 'low';
      return `<tr>
        <td>${flag} ${escapeHtml(c.destination)}</td>
        <td>Visa corridor</td>
        <td><span class="rate-bar ${barClass}" style="width: ${Math.min(100, c.successRate)}%"></span> ${c.successRate.toFixed(0)}%</td>
        <td>—</td>
        <td class="trend-${trend}">${trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'}</td>
      </tr>`;
    }).join('');
  }

  function renderTopCorridors(corridors) {
    const ul = document.querySelector('.corridor-list');
    if (!ul) return;
    if (corridors.length === 0) {
      ul.innerHTML = '<li>No data for this passport yet.</li>';
      return;
    }
    ul.innerHTML = corridors.slice(0, 4).map((c) => {
      const flag = FLAGS[c.destinationCode] || '🌍';
      const pct = Math.round(c.successRate);
      return `<li><span class="corridor-flag">${flag}</span> ${escapeHtml(c.destination)} <span class="match-badge">${pct}% MATCH</span><br><small>Success rate from outcome data</small></li>`;
    }).join('');
  }

  function renderOriginRank(passportCode, passportName) {
    const card = document.querySelector('.origin-rank-card');
    if (!card) return;
    const flag = FLAGS[passportCode] || '🌍';
    card.innerHTML = `<span class="origin-rank-flag">${flag}</span><span class="origin-rank">${escapeHtml(passportName)} — Corridor view</span>`;
  }

  function buildMapCorridors(originCode, originName, corridors) {
    const origin = getOriginCoords(originCode);
    return corridors.map((c) => {
      const dest = getDestCoords(c.destination, c.destinationCode);
      return {
        origin,
        originName: originName || 'Origin',
        target: dest,
        targetName: c.destination,
        rate: Math.round(c.successRate),
        trend: c.successRate >= 70 ? 'up' : c.successRate >= 50 ? 'stable' : 'down',
      };
    });
  }

  function initCorridorMap(mapEl, corridors) {
    if (typeof L === 'undefined') {
      mapEl.innerHTML = '<p class="map-error">Map library failed to load. Please refresh the page.</p>';
      return;
    }
    if (corridorMapInstance) {
      corridorMapInstance.remove();
      corridorMapInstance = null;
    }
    mapEl.innerHTML = '';
    const map = L.map('corridorMap', { scrollWheelZoom: true }).setView([30, 20], 2);
    corridorMapInstance = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const originIcon = L.divIcon({
      className: 'corridor-origin-marker',
      html: '<span class="marker-dot origin"></span>',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    const targetIcon = (rate, trend) =>
      L.divIcon({
        className: 'corridor-target-marker',
        html: `<span class="marker-dot target rate-${trend}" title="${rate}%">${rate}%</span>`,
        iconSize: [36, 24],
        iconAnchor: [18, 12],
      });

    const originAdded = new Set();
    corridors.forEach((c) => {
      const key = c.origin.join(',');
      if (!originAdded.has(key)) {
        L.marker(c.origin, { icon: originIcon })
          .addTo(map)
          .bindPopup(`<strong>Origin:</strong> ${c.originName}`);
        originAdded.add(key);
      }
      L.marker(c.target, { icon: targetIcon(c.rate, c.trend) })
        .addTo(map)
        .bindPopup(`<strong>${c.targetName}</strong><br>Success rate: ${c.rate}%`);
      L.polyline([c.origin, c.target], {
        color: c.rate >= 70 ? '#16a34a' : c.rate >= 50 ? '#eab308' : '#dc2626',
        weight: 2,
        opacity: 0.7,
        dashArray: '5, 10',
      })
        .addTo(map)
        .bindPopup(`${c.originName} → ${c.targetName}: ${c.rate}%`);
    });

    map.invalidateSize();
  }

  async function applyPassportFilter() {
    const select = document.querySelector('.origin-select');
    const passportCode = select?.value || 'DEU';
    const passportName = select?.selectedOptions?.[0]?.text?.replace(/\s*\([A-Z]+\)\s*$/, '') || 'Germany';

    const corridors = await fetchCorridors(passportCode);
    currentCorridors = corridors;

    renderOpportunityTable(corridors);
    renderTopCorridors(corridors);
    renderOriginRank(passportCode, passportName);

    const mapEl = document.getElementById('corridorMap');
    if (mapEl && mapEl.style.display !== 'none') {
      const mapCorridors = buildMapCorridors(passportCode, passportName, corridors);
      initCorridorMap(mapEl, mapCorridors);
    }
  }

  document.getElementById('btnInitMap')?.addEventListener('click', async function () {
    const placeholder = document.getElementById('mapPlaceholder');
    const mapEl = document.getElementById('corridorMap');
    if (!placeholder || !mapEl) return;

    placeholder.style.display = 'none';
    mapEl.style.display = 'block';
    mapEl.innerHTML = '';

    const select = document.querySelector('.origin-select');
    const passportCode = select?.value || 'DEU';
    const passportName = select?.selectedOptions?.[0]?.text?.replace(/\s*\([A-Z]+\)\s*$/, '') || 'Germany';

    const corridors = currentCorridors.length ? currentCorridors : await fetchCorridors(passportCode);
    const mapCorridors = buildMapCorridors(passportCode, passportName, corridors);

    requestAnimationFrame(() => {
      initCorridorMap(mapEl, mapCorridors);
    });
  });

  document.querySelector('.origin-select')?.addEventListener('change', applyPassportFilter);

  document.getElementById('filterAgeBracket')?.addEventListener('change', applyPassportFilter);
  document.getElementById('filterIncomeClass')?.addEventListener('change', applyPassportFilter);

  applyPassportFilter();
})();
