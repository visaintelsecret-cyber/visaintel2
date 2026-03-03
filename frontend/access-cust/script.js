/**
 * Secure Access Terminal — Customer shortlink landing
 * Token from URL, validation, countdown, Initialize Session
 */

(function () {
  const apiBase = window.VISAINTEL_API_URL || '';

  const tokenInput = document.getElementById('tokenInput');
  const tokenError = document.getElementById('tokenError');
  const btnInit = document.getElementById('btnInit');
  const toggleVis = document.querySelector('.toggle-visibility');
  const countHours = document.getElementById('countHours');
  const countMinutes = document.getElementById('countMinutes');
  const countSeconds = document.getElementById('countSeconds');
  const sessionIdEl = document.getElementById('sessionId');

  let expiresAt = null;
  let countdownInterval = null;

  // Apply country-specific theme (flag, name, colors) from URL param
  function updateCountryTheme() {
    const { country } = getParamsFromUrl();
    const destCfg = window.VISAINTEL_DESTINATIONS;
    const code = destCfg ? (destCfg.formValueToCode(country) || country) : country;
    const bannerStyle = destCfg?.getBannerStyle(code) || { bannerColor: '#1e3a5f', bannerColorDark: '#152a45', flagEmoji: '🌍', logoText: '' };
    const accent = bannerStyle.bannerColor || '#1e3a5f';
    const dark = bannerStyle.bannerColorDark || accent;

    document.documentElement.style.setProperty('--country-accent', accent);
    document.documentElement.style.setProperty('--country-accent-dark', dark);
    const m = accent.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
    if (m) {
      const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
      document.documentElement.style.setProperty('--country-accent-text', lum > 0.6 ? '#1e293b' : '#fff');
    } else {
      document.documentElement.style.setProperty('--country-accent-text', '#fff');
    }
    if (m) {
      const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
      document.documentElement.style.setProperty('--country-accent-20', `rgba(${r},${g},${b},0.2)`);
      document.documentElement.style.setProperty('--country-accent-40', `rgba(${r},${g},${b},0.4)`);
    } else {
      document.documentElement.style.setProperty('--country-accent-20', 'rgba(30,58,95,0.2)');
      document.documentElement.style.setProperty('--country-accent-40', 'rgba(30,58,95,0.4)');
    }

    const brandName = document.getElementById('brandName');
    const brandTagline = document.getElementById('brandTagline');
    const brandFlag = document.getElementById('brandFlag');
    if (brandName && destCfg && code) {
      const displayName = destCfg.getCountryNameForDisplay(code);
      brandName.textContent = displayName || 'Visaintel';
    } else if (brandName) {
      brandName.textContent = 'Visaintel';
    }
    if (brandTagline) brandTagline.textContent = 'Secure Access Terminal';
    if (brandFlag) {
      if (bannerStyle.flagUrl) {
        brandFlag.innerHTML = `<img src="${bannerStyle.flagUrl}" alt="" class="brand-flag-img" loading="lazy">`;
      } else {
        brandFlag.innerHTML = `<span class="brand-flag-emoji">${bannerStyle.flagEmoji}</span>`;
      }
    }
  }

  // Parse token, expires, country, visaType from URL (?token=xxx&expires=ISO8601&country=UK&visaType=B1)
  function getParamsFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash ? new URLSearchParams(window.location.hash.slice(1)) : null;
    const token = params.get('token') || (hash && hash.get('token')) || '';
    const expires = params.get('expires') || (hash && hash.get('expires')) || '';
    const country = params.get('country') || (hash && hash.get('country')) || '';
    const visaType = params.get('visaType') || (hash && hash.get('visaType')) || '';
    return { token, expires, country, visaType };
  }

  // Generate session ID (SI-XXXX-XXX-XXXX)
  function generateSessionId() {
    const r = () => Math.random().toString(36).slice(2, 6).toUpperCase();
    return `SI-${Date.now().toString(36).slice(-4).toUpperCase()}-${r().slice(0, 3)}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;
  }

  // Validate token via API (try applicant token first, then access link)
  async function validateToken(token) {
    const t = String(token || '').trim();
    if (!t) return { valid: false, error: 'Token required' };
    const tryApplicant = async () => {
      const res = await fetch(`${apiBase}/api/auth/applicant/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: t }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.valid && data.caseId) {
        return { valid: true, caseId: data.caseId, expiresAt: data.expiresAt || null };
      }
      return null;
    };
    const tryAccessLink = async () => {
      const res = await fetch(`${apiBase}/api/access-links/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: t }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.valid) {
        return { valid: true, expiresAt: data.expiresAt, linkId: data.linkId };
      }
      return null;
    };
    const result = await tryApplicant();
    if (result) return result;
    const linkResult = await tryAccessLink();
    if (linkResult) return linkResult;
    return { valid: false, error: 'Invalid or expired token' };
  }

  // Update countdown display
  function updateCountdown() {
    if (!expiresAt) {
      countHours.textContent = '00';
      countMinutes.textContent = '00';
      countSeconds.textContent = '00';
      return;
    }
    const diff = new Date(expiresAt) - new Date();
    if (diff <= 0) {
      countHours.textContent = '00';
      countMinutes.textContent = '00';
      countSeconds.textContent = '00';
      if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
      }
      btnInit.disabled = true;
      return;
    }
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    countHours.textContent = String(h).padStart(2, '0');
    countMinutes.textContent = String(m).padStart(2, '0');
    countSeconds.textContent = String(s).padStart(2, '0');
  }

  function clearError() {
    tokenError.textContent = '';
    tokenError.hidden = true;
    tokenInput.classList.remove('error');
  }

  // Visibility toggle
  if (toggleVis && tokenInput) {
    toggleVis.addEventListener('click', () => {
      const isPass = tokenInput.type === 'password';
      tokenInput.type = isPass ? 'text' : 'password';
      toggleVis.classList.toggle('visible', isPass);
      toggleVis.setAttribute('aria-label', isPass ? 'Hide token' : 'Show token');
    });
  }

  // Initialize Session
  if (btnInit) {
    btnInit.addEventListener('click', async () => {
      const token = tokenInput?.value?.trim();
      if (!token) return;
      clearError();
      btnInit.disabled = true;
      try {
        const result = await validateToken(token);
        if (!result.valid) {
          btnInit.disabled = false;
          return;
        }
        // Store token and destination for assessment page (session + localStorage for persistence)
        const urlParams = getParamsFromUrl();
        const country = result.country || urlParams.country;
        const visaType = result.visaType || urlParams.visaType;
        sessionStorage.setItem('visaintel_access_link_token', token);
        sessionStorage.setItem('visaintel_access_link_expires', result.expiresAt || '');
        sessionStorage.setItem('visaintel_access_link_id', result.linkId || '');
        if (country) {
          sessionStorage.setItem('visaintel_destination_country', country);
          localStorage.setItem('visaintel_destination_country', country);
        }
        if (visaType) {
          sessionStorage.setItem('visaintel_visa_type', visaType);
          localStorage.setItem('visaintel_visa_type', visaType);
        }
        if (result.expiresAt) {
          localStorage.setItem('visaintel_access_link_token', token);
          localStorage.setItem('visaintel_access_link_expires', result.expiresAt);
        }
        // Redirect to DS-160 form with params in URL (permanent, survives tab close)
        const formUrl = new URL('/ds160-form/', window.location.origin);
        formUrl.searchParams.set('token', token);
        if (country) formUrl.searchParams.set('country', country);
        if (visaType) formUrl.searchParams.set('visaType', visaType);
        if (result.expiresAt) formUrl.searchParams.set('expires', result.expiresAt);
        window.location.href = formUrl.toString();
      } catch (_) {
        btnInit.disabled = false;
      }
    });
  }

  // Start countdown immediately
  function startCountdown(expiry) {
    expiresAt = expiry;
    updateCountdown();
    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = setInterval(updateCountdown, 1000);
  }

  // On load: apply country theme, pre-fill from URL, start countdown
  // Never auto-redirect — user must see the login page and countdown, then click to proceed
  (async function init() {
    updateCountryTheme();
    const { token: urlToken, expires: urlExpires } = getParamsFromUrl();

    if (urlToken && tokenInput) {
      tokenInput.value = urlToken;
      tokenInput.type = 'password';
      clearError();

      // If expires in URL: start countdown immediately so user sees remaining time
      let parsedExpires = null;
      if (urlExpires) {
        try {
          const exp = decodeURIComponent(urlExpires);
          const d = new Date(exp);
          if (!isNaN(d.getTime())) parsedExpires = d;
        } catch (_) {}
      }
      if (parsedExpires) {
        startCountdown(parsedExpires.toISOString());
      }

      // Validate in background to get expiresAt for countdown; do NOT auto-redirect
      btnInit.disabled = true;
      try {
        const result = await validateToken(urlToken);
        if (result.valid) {
          if (!expiresAt && result.expiresAt) startCountdown(result.expiresAt);
          else if (result.expiresAt) expiresAt = result.expiresAt;
          // Store session data for when user clicks — user must click to proceed
          const urlParams = getParamsFromUrl();
          const country = result.country || urlParams.country;
          const visaType = result.visaType || urlParams.visaType;
          sessionStorage.setItem('visaintel_access_link_token', urlToken);
          sessionStorage.setItem('visaintel_access_link_expires', result.expiresAt || '');
          sessionStorage.setItem('visaintel_access_link_id', result.linkId || '');
          if (country) {
            sessionStorage.setItem('visaintel_destination_country', country);
            localStorage.setItem('visaintel_destination_country', country);
          }
          if (visaType) {
            sessionStorage.setItem('visaintel_visa_type', visaType);
            localStorage.setItem('visaintel_visa_type', visaType);
          }
          if (result.expiresAt) {
            localStorage.setItem('visaintel_access_link_token', urlToken);
            localStorage.setItem('visaintel_access_link_expires', result.expiresAt);
          }
          // Re-enable button so user can view countdown and click to proceed
          btnInit.disabled = false;
        } else {
          btnInit.disabled = false;
        }
      } catch (_) {
        btnInit.disabled = false;
      }
    } else {
      updateCountdown();
    }

    // Session ID
    if (sessionIdEl) {
      sessionIdEl.textContent = generateSessionId();
    }
  })();
})();
