/**
 * API Docs — Navigation, scroll to section, sandbox execute, code tabs
 */
(function () {
  const btnExecute = document.getElementById('btnExecute');
  const sandboxLimit = document.getElementById('sandboxLimit');
  const sandboxStatus = document.getElementById('sandboxStatus');
  const mainScroll = document.getElementById('mainScroll');

  function syncNavFromHash() {
    const hash = (window.location.hash || '#intro').replace(/^#/, '') || 'intro';
    const target = document.getElementById(hash);
    document.querySelectorAll('.nav-item').forEach((item) => {
      item.classList.toggle('active', item.getAttribute('href') === '#' + hash);
    });
    if (target && mainScroll) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  document.querySelectorAll('.nav-item').forEach((item) => {
    item.addEventListener('click', (e) => {
      const href = item.getAttribute('href');
      if (href && href.startsWith('#')) {
        e.preventDefault();
        const id = href.slice(1);
        window.location.hash = id;
        syncNavFromHash();
      }
    });
  });

  window.addEventListener('hashchange', syncNavFromHash);
  syncNavFromHash();

  document.querySelectorAll('.nav-group-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      btn.classList.toggle('expanded');
      const items = btn.nextElementSibling;
      if (items) items.classList.toggle('collapsed');
    });
  });

  document.querySelectorAll('.code-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.code-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
    });
  });

  document.querySelector('.btn-copy')?.addEventListener('click', () => {
    const code = document.querySelector('.code-content code')?.textContent;
    if (code) {
      navigator.clipboard.writeText(code);
      const btn = document.querySelector('.btn-copy');
      const orig = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = orig; }, 1500);
    }
  });

  if (btnExecute) {
    btnExecute.addEventListener('click', async () => {
      const limit = sandboxLimit?.value || '50';
      const status = sandboxStatus?.value || '';
      let url = `${window.location.origin}/api/cases?limit=${limit}`;
      if (status) url += `&status=${status}`;

      const token = localStorage.getItem('visaintel_access_token');
      if (!token) {
        alert('Please log in first to execute requests.');
        return;
      }

      try {
        btnExecute.disabled = true;
        btnExecute.textContent = 'Executing...';
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        alert(`Response: ${res.status}\n\n${JSON.stringify(data, null, 2).slice(0, 500)}${JSON.stringify(data).length > 500 ? '...' : ''}`);
      } catch (err) {
        alert('Request failed: ' + err.message);
      } finally {
        btnExecute.disabled = false;
        btnExecute.textContent = 'Execute Request';
      }
    });
  }
})();
