/**
 * Customer Assessment — Step navigation, token guard, form interactions
 */

(function () {
  const token = sessionStorage.getItem('visaintel_access_link_token');
  if (!token) {
    window.location.href = '/access-cust/';
    return;
  }

  const steps = document.querySelectorAll('.assessment-step');
  const destHeader = document.getElementById('destinationHeader');

  let currentStep = 1;

  function goToStep(stepNum) {
    currentStep = stepNum;
    steps.forEach((el) => {
      const n = parseInt(el.dataset.step, 10);
      el.classList.toggle('hidden', n !== stepNum);
    });
    document.querySelectorAll('.sidebar-nav-item').forEach((btn) => {
      const n = parseInt(btn.dataset.navStep, 10);
      const isActive = n === stepNum;
      btn.classList.toggle('bg-primary', isActive);
      btn.classList.toggle('text-white', isActive);
      btn.classList.toggle('text-slate-500', !isActive);
      btn.classList.toggle('font-bold', isActive);
      btn.classList.toggle('font-medium', !isActive);
    });
    if (stepNum >= 7) {
      if (destHeader) destHeader.style.display = 'none';
    } else {
      if (destHeader) destHeader.style.display = '';
    }
    updateDestinationHeader();
    if (stepNum === 6) populateReview();
    if (stepNum === 5) {
      if (typeof renderVisaSpecificDocs === 'function') renderVisaSpecificDocs();
      if (typeof updateDocSummary === 'function') updateDocSummary();
      DOC_TYPES.forEach((t) => { if (typeof updateDocStatus === 'function') updateDocStatus(t); });
      if (typeof updateDocStatus === 'function') updateDocStatus('passport');
    }
  }

  function getVal(selector) {
    const el = document.querySelector(`[data-review="${selector}"]`);
    if (!el) return '';
    if (el.tagName === 'SELECT') {
      const opt = el.options[el.selectedIndex];
      return opt ? String(opt.value || opt.textContent || '').trim() : '';
    }
    const v = el.value != null ? el.value : el.textContent;
    return String(v || '').trim();
  }

  function getDestinationConfig() {
    const cfg = window.VISAINTEL_DESTINATIONS;
    const country = sessionStorage.getItem('visaintel_destination_country') || getVal('destinationCountry') || '';
    const visaType = sessionStorage.getItem('visaintel_visa_type') || getVal('visaType') || document.getElementById('visaTypeSelect')?.value || '';
    const code = cfg ? cfg.formValueToCode(country) || country : country;
    const c = String(code).toUpperCase().replace(/\s+/g, '');
    const v = String(visaType).trim();
    const displayName = cfg ? cfg.getCountryNameForDisplay(code) || country : country;
    const headerCfg = cfg?.getHeaderConfig(code) || { agency: 'CONSULAR APPLICATION CENTER', sub: '' };
    const isUK = c === 'UK' || c.includes('UK') || c === 'UNITEDKINGDOM';
    const isUS = c === 'US' || c.includes('US') || c === 'UNITEDSTATES';
    const usB1B2 = ['B1', 'B2', 'B1-Conference', 'B1-Sports'].includes(v);
    if (isUK) {
      return { dest: 'uk', agency: headerCfg.agency, sub: headerCfg.sub, title: 'UK VISITOR VISA APPLICATION' };
    }
    if (isUS && usB1B2) {
      return { dest: 'us', agency: headerCfg.agency, sub: headerCfg.sub, title: 'US DS-160 VISA FORM' };
    }
    if (isUS && v) {
      return { dest: 'us', agency: headerCfg.agency, sub: headerCfg.sub, title: `US ${v} VISA APPLICATION` };
    }
    if (isUS) {
      return { dest: 'us', agency: headerCfg.agency, sub: headerCfg.sub, title: 'US VISA APPLICATION' };
    }
    if (country && v) {
      return { dest: 'default', agency: headerCfg.agency, sub: headerCfg.sub, title: `${displayName.toUpperCase()} — ${v} APPLICATION` };
    }
    if (country) {
      return { dest: 'default', agency: headerCfg.agency, sub: headerCfg.sub, title: `${displayName.toUpperCase()} VISA APPLICATION` };
    }
    return { dest: 'default', agency: 'VISA APPLICATION CENTER', sub: '', title: 'VISA APPLICATION' };
  }

  function updateDestinationHeader() {
    const cfg = getDestinationConfig();
    const destCfg = window.VISAINTEL_DESTINATIONS;
    const country = sessionStorage.getItem('visaintel_destination_country') || getVal('destinationCountry') || '';
    const code = destCfg ? destCfg.formValueToCode(country) || country : country;
    const bannerStyle = destCfg?.getBannerStyle(code) || { bannerColor: '#1e3a5f', bannerColorDark: '#152a45', flagEmoji: '🌍', logoText: '' };

    const header = document.getElementById('destinationHeader');
    const bannerEl = document.getElementById('consulateBanner');
    const logoEl = document.getElementById('consulateLogo');
    const flagEl = document.getElementById('consulateFlag');
    const titleEl = document.getElementById('destinationHeaderText');
    const agencyEl = document.getElementById('consulateAgencyName');
    const subEl = document.getElementById('consulateAgencySub');

    if (header) header.setAttribute('data-destination', cfg.dest);
    if (bannerEl) {
      const c = bannerStyle.bannerColor || '#1e3a5f';
      const d = bannerStyle.bannerColorDark || c;
      const m = c.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
      const highlight = m ? '#' + [m[1], m[2], m[3]].map((x) => {
        const n = parseInt(x, 16);
        const v = Math.min(255, n + (n < 128 ? 14 : 8));
        return v.toString(16).padStart(2, '0');
      }).join('') : c;
      bannerEl.style.background = `linear-gradient(180deg, ${highlight} 0%, ${c} 22%, ${d} 100%)`;
    }
    if (logoEl) {
      if (bannerStyle.logoUrl) {
        logoEl.innerHTML = `<img src="${bannerStyle.logoUrl}" alt="" class="consulate-logo-img">`;
      } else if (bannerStyle.flagUrlSmall) {
        logoEl.innerHTML = `<img src="${bannerStyle.flagUrlSmall}" alt="" class="consulate-logo-img" loading="lazy">`;
      } else if (bannerStyle.logoText) {
        logoEl.innerHTML = `<span class="consulate-logo-initials">${bannerStyle.logoText}</span>`;
      } else {
        logoEl.innerHTML = '<span class="consulate-logo-globe" aria-hidden="true">🌐</span>';
      }
    }
    if (flagEl) {
      if (bannerStyle.flagUrl) {
        flagEl.innerHTML = `<img src="${bannerStyle.flagUrl}" alt="" class="consulate-flag-img" loading="lazy">`;
      } else {
        flagEl.innerHTML = `<span class="consulate-flag-emoji">${bannerStyle.flagEmoji}</span>`;
      }
    }
    const accent = bannerStyle.bannerColor || '#1e3a5f';
    const dark = bannerStyle.bannerColorDark || accent;
    document.documentElement.style.setProperty('--country-accent', accent);
    document.documentElement.style.setProperty('--country-accent-dark', dark);
    const m = accent.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
    if (m) {
      const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
      document.documentElement.style.setProperty('--country-accent-5', `rgba(${r},${g},${b},0.05)`);
      document.documentElement.style.setProperty('--country-accent-10', `rgba(${r},${g},${b},0.1)`);
      document.documentElement.style.setProperty('--country-accent-20', `rgba(${r},${g},${b},0.2)`);
      document.documentElement.style.setProperty('--country-accent-30', `rgba(${r},${g},${b},0.3)`);
    } else {
      document.documentElement.style.setProperty('--country-accent-5', 'rgba(30,58,95,0.05)');
      document.documentElement.style.setProperty('--country-accent-10', 'rgba(30,58,95,0.1)');
      document.documentElement.style.setProperty('--country-accent-20', 'rgba(30,58,95,0.2)');
      document.documentElement.style.setProperty('--country-accent-30', 'rgba(30,58,95,0.3)');
    }
    if (titleEl) titleEl.textContent = cfg.title;
    if (agencyEl) agencyEl.textContent = cfg.agency;
    if (subEl) {
      subEl.textContent = cfg.sub;
      subEl.style.display = cfg.sub ? '' : 'none';
    }
  }

  function setReview(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val || '—';
  }

  function formatDate(val) {
    if (!val) return '—';
    try {
      const d = new Date(val);
      return isNaN(d.getTime()) ? val : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch (_) { return val; }
  }

  function getTiesLabels() {
    const labels = [];
    const map = [
      ['tieResidential', 'Residential Ownership'],
      ['tieCommercial', 'Commercial Property'],
      ['tieBusinessLicense', 'Business License Holder'],
      ['tieEmployment', 'Active Employment Contract'],
      ['tieDependentParents', 'Dependent Parents'],
      ['tieSpouseChildren', 'Spouse/Children Staying']
    ];
    map.forEach(([sel, label]) => {
      const el = document.querySelector(`[data-review="${sel}"]`);
      if (el?.checked) labels.push(label);
    });
    return labels.join(', ');
  }

  function getSecurityVal(q) {
    const btn = document.querySelector(`.btn-security[data-q="${q}"].bg-primary`);
    return btn ? (btn.dataset.val === 'yes' ? 'Yes' : 'No') : '';
  }

  function getWork() {
    const rows = document.querySelectorAll('.work-row');
    return Array.from(rows).map((row) => {
      const empType = row.querySelector('[data-review-work="employmentType"]')?.value || '';
      const name = row.querySelector('[data-review-work="name"]')?.value?.trim() || '';
      const start = row.querySelector('[data-review-work="startDate"]')?.value || '';
      const salary = row.querySelector('[data-review-work="salary"]')?.value?.trim() || '';
      const parts = empType ? [empType] : [];
      if (name) parts.push(name);
      if (start) parts.push(formatDate(start));
      if (salary) parts.push(salary);
      return parts.length ? parts.join(' · ') : null;
    }).filter(Boolean).join('; ');
  }
  function getEducation() {
    const rows = document.querySelectorAll('.education-row');
    return Array.from(rows).map((row) => {
      const name = row.querySelector('[data-review-edu="name"]')?.value?.trim() || '';
      const degree = row.querySelector('[data-review-edu="degree"]')?.value?.trim() || '';
      const start = row.querySelector('[data-review-edu="startDate"]')?.value || '';
      const end = row.querySelector('[data-review-edu="endDate"]')?.value || '';
      const parts = name ? [name] : [];
      if (degree) parts.push(degree);
      if (start) parts.push(formatDate(start));
      if (end) parts.push(formatDate(end));
      return parts.length ? parts.join(' · ') : null;
    }).filter(Boolean).join('; ');
  }
  function getTraining() {
    const rows = document.querySelectorAll('.training-row');
    return Array.from(rows).map((row) => {
      const name = row.querySelector('[data-review-train="name"]')?.value?.trim() || '';
      const inst = row.querySelector('[data-review-train="institution"]')?.value?.trim() || '';
      const date = row.querySelector('[data-review-train="date"]')?.value || '';
      const parts = name ? [name] : [];
      if (inst) parts.push(inst);
      if (date) parts.push(formatDate(date));
      return parts.length ? parts.join(' · ') : null;
    }).filter(Boolean).join('; ');
  }

  function getDigitalFootprint() {
    const rows = document.querySelectorAll('.platform-row');
    return Array.from(rows).map((row) => {
      const sel = row.querySelector('[data-review-platform="platform"]');
      const inp = row.querySelector('[data-review-platform="handle"]');
      const platform = sel?.options?.[sel.selectedIndex]?.textContent?.trim();
      const handle = inp?.value?.trim();
      const parts = platform ? [platform] : [];
      if (handle) parts.push(handle);
      return parts.join(': ');
    }).filter((s) => s.length > 0).join('; ');
  }

  function populateReview() {
    // Identity (Step 1)
    const surnames = getVal('surnames');
    const givenNames = getVal('givenNames');
    const fullName = [surnames, givenNames].filter(Boolean).join(' ') || getVal('fullNameAlt');
    setReview('review-fullName', fullName || '—');
    setReview('review-fullNameAlt', getVal('fullNameAlt'));
    setReview('review-telecodeName', getVal('telecodeName'));
    setReview('review-alias', getVal('alias'));
    setReview('review-sex', getVal('sex'));
    setReview('review-dob', formatDate(getVal('dob')));
    setReview('review-placeOfBirth', getVal('placeOfBirth'));
    setReview('review-countryOfBirth', getVal('countryOfBirth'));
    setReview('review-nationality', getVal('nationality'));
    setReview('review-secondaryCitizenship', getVal('secondaryCitizenship'));
    setReview('review-nationalId', getVal('nationalId'));
    setReview('review-maritalStatus', getVal('maritalStatus'));
    const phones = [getVal('phonePrimary'), getVal('phoneSecondary'), getVal('phoneWork')].filter(Boolean);
    setReview('review-homeAddress', getVal('homeAddress'));
    setReview('review-phone', phones.join(' · ') || '—');
    setReview('review-email', getVal('email'));
    setReview('review-digitalFootprint', getDigitalFootprint());
    setReview('review-work', getWork());
    setReview('review-education', getEducation());
    setReview('review-training', getTraining());

    // Passport (Step 2)
    setReview('review-passportType', getVal('passportType'));
    setReview('review-docNumber', getVal('docNumber'));
    setReview('review-passportBookNumber', getVal('passportBookNumber'));
    setReview('review-issuingCountry', getVal('issuingCountry'));
    setReview('review-passportIssuePlace', getVal('passportIssuePlace'));
    setReview('review-dateOfIssue', formatDate(getVal('dateOfIssue')));
    setReview('review-expiryDate', formatDate(getVal('expiryDate')));
    const dropZone = document.getElementById('dropZone');
    const photoName = dropZone?.querySelector('h4')?.textContent;
    const fileInput = document.getElementById('fileInput');
    const hasFile = fileInput?.files?.length;
    setReview('review-passportPhoto', hasFile ? (photoName && photoName !== 'Upload passport photograph' ? photoName : 'Uploaded') : '—');

    // Family (Step 3)
    setReview('review-spouseName', getVal('spouseName'));
    setReview('review-spouseDob', formatDate(getVal('spouseDob')));
    setReview('review-spouseCitizenship', getVal('spouseCitizenship'));
    const childRows = document.querySelectorAll('#childrenTableBody tr[data-review-row="child"]');
    const childText = Array.from(childRows).map((tr) => {
      const name = tr.querySelector('[data-review-cell="name"]')?.textContent?.trim();
      const age = tr.querySelector('[data-review-cell="age"]')?.textContent?.trim();
      const rel = tr.querySelector('[data-review-cell="relationship"]')?.textContent?.trim();
      const loc = tr.querySelector('[data-review-cell="location"]')?.textContent?.trim();
      const parts = name ? [name] : [];
      if (age) parts.push(age + ' yrs');
      if (rel) parts.push(rel);
      if (loc) parts.push(loc);
      return parts.length ? parts.join(' · ') : null;
    }).filter(Boolean).join('; ');
    setReview('review-children', childText || '—');
    const p1 = getVal('parent1Name');
    const p1In = getVal('parent1InTarget');
    setReview('review-parent1', p1 ? `${p1}${getVal('parent1Dob') ? ' (DOB: ' + formatDate(getVal('parent1Dob')) + ')' : ''}${p1In ? ' · ' + p1In + ' in target' : ''}` : '—');
    const p2 = getVal('parent2Name');
    const p2In = getVal('parent2InTarget');
    setReview('review-parent2', p2 ? `${p2}${getVal('parent2Dob') ? ' (DOB: ' + formatDate(getVal('parent2Dob')) + ')' : ''}${p2In ? ' · ' + p2In + ' in target' : ''}` : '—');
    setReview('review-immediateRelatives', getVal('immediateRelatives'));
    setReview('review-proofOfTies', getTiesLabels() || '—');
    setReview('review-tiesStatement', getVal('tiesStatement'));

    // Travel (Step 4)
    setReview('review-destinationCountry', getVal('destinationCountry'));
    setReview('review-visaType', getVal('visaType'));
    setReview('review-embassyLocation', getVal('embassyLocation'));
    setReview('review-residenceState', getVal('residenceState'));
    setReview('review-tripPurpose', getVal('tripPurpose'));
    setReview('review-stayAddress', getVal('stayAddress'));
    setReview('review-tripPayer', getVal('tripPayer'));
    const contactParts = [getVal('contactName'), getVal('contactOrg'), getVal('contactRelationship')].filter(Boolean);
    setReview('review-contact', contactParts.length ? contactParts.join(' · ') : '—');
    const companionRows = document.querySelectorAll('.companion-row');
    const companionText = Array.from(companionRows).map((row) => {
      const name = row.querySelector('[data-review-companion="name"]')?.value?.trim();
      const rel = row.querySelector('[data-review-companion="relationship"]')?.value?.trim();
      const age = row.querySelector('[data-review-companion="age"]')?.value?.trim();
      const parts = name ? [name] : [];
      if (rel) parts.push(rel);
      if (age) parts.push(age + ' yrs');
      return parts.length ? parts.join(' · ') : null;
    }).filter(Boolean).join('; ');
    setReview('review-travelCompanions', companionText || '—');
    const visaRows = document.querySelectorAll('.visa-row');
    const visaText = Array.from(visaRows).map((row) => {
      const country = row.querySelector('[data-review-visa="country"]')?.value?.trim();
      const num = row.querySelector('[data-review-visa="number"]')?.value?.trim();
      const date = row.querySelector('[data-review-visa="dateIssued"]')?.value?.trim();
      const parts = country ? [country] : [];
      if (num) parts.push('#' + num);
      if (date) parts.push(formatDate(date));
      return parts.length ? parts.join(' ') : null;
    }).filter(Boolean).join('; ');
    setReview('review-visaIssued', visaText || '—');
    const travelRows = document.querySelectorAll('#travelTableBody tr[data-review-row="travel"]');
    const travelText = Array.from(travelRows).map((tr) => {
      const cell = (sel) => {
        const el = tr.querySelector(`[data-review-cell="${sel}"]`);
        return el?.value != null ? String(el.value).trim() : (el?.textContent || '').trim();
      };
      const country = cell('country');
      const date = cell('date');
      const purpose = cell('purpose');
      const duration = cell('duration');
      const parts = country ? [country] : [];
      if (date) parts.push(formatDate(date));
      if (purpose) parts.push(purpose);
      if (duration) parts.push(duration + ' days');
      return parts.length ? parts.join(' · ') : null;
    }).filter(Boolean).join('; ');
    setReview('review-travelEntries', travelText || '—');
    const refusal = document.querySelector('input[name="refusal"]:checked');
    setReview('review-visaRefusal', refusal?.value === 'yes' ? 'Yes' : refusal?.value === 'no' ? 'No' : '—');
    setReview('review-refusalExplanation', getVal('refusalExplanation'));
    setReview('review-security0', getSecurityVal('0'));
    setReview('review-security1', getSecurityVal('1'));
    setReview('review-security2', getSecurityVal('2'));
    setReview('review-security3', getSecurityVal('3'));

    // Documents (Step 5)
    const docPassport = document.getElementById('docInputPassport')?.files;
    const proofCount = (window.docFiles && window.docFiles.proofOfFunds) ? window.docFiles.proofOfFunds.length : 0;
    const empCount = (window.docFiles && window.docFiles.employmentLetter) ? window.docFiles.employmentLetter.length : 0;
    const businessCount = (window.docFiles && window.docFiles.businessCAC) ? window.docFiles.businessCAC.length : 0;
    const passportOk = docPassport?.length > 0;
    const proofOk = proofCount > 0;
    const empOrBusinessOk = empCount > 0 || businessCount > 0;
    const requiredOk = passportOk && proofOk && empOrBusinessOk;
    setReview('review-doc-passport', passportOk ? (docPassport[0]?.name || 'Uploaded') : '—');
    setReview('review-doc-bank', proofOk ? `${proofCount} file(s) uploaded` : '—');
    setReview('review-doc-employment', empOrBusinessOk ? (empCount > 0 ? `${empCount} file(s) uploaded` : `${businessCount} file(s) business docs`) : '—');
    const additionalRows = (window.docAdditional || []).filter((r) => r.title && r.files.length > 0);
    setReview('review-doc-additional', additionalRows.length > 0
      ? additionalRows.map((r) => `${r.title}: ${r.files.length} file(s)`).join('; ')
      : '—');
    const overallEl = document.getElementById('review-docs-overall-status');
    if (overallEl) {
      overallEl.textContent = requiredOk ? 'ALL SUBMITTED' : 'MISSING REQUIRED';
      overallEl.className = 'ml-auto px-3 py-1 rounded-full text-xs font-bold uppercase ' + (requiredOk ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800');
    }
    ['review-doc-passport', 'review-doc-bank', 'review-doc-employment'].forEach((id, i) => {
      const el = document.getElementById(id);
      if (el) {
        const ok = [passportOk, proofOk, empOrBusinessOk][i];
        el.classList.toggle('text-emerald-600', ok);
        el.classList.toggle('text-amber-600', !ok);
      }
    });

    // Meta
    const mod = document.getElementById('review-modified');
    if (mod) mod.textContent = new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  }

  // Nav links (sidebar)
  document.querySelectorAll('.sidebar-nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = parseInt(btn.dataset.navStep, 10);
      if (n >= 1 && n <= 6) goToStep(n);
    });
  });

  // Next buttons
  document.querySelectorAll('.btn-next').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = parseInt(btn.dataset.next, 10);
      if (next) goToStep(next);
    });
  });

  // Prev buttons
  document.querySelectorAll('.btn-prev').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prev = parseInt(btn.dataset.prev, 10);
      if (prev) goToStep(prev);
    });
  });

  // Final Review -> Confirmation page
  document.querySelector('.btn-submit')?.addEventListener('click', () => {
    goToStep(5);
  });

  // Validate required sections before submission — blocks submit if visa-type requirements not met
  function validateSubmission() {
    const errors = [];
    const visaType = getVal('visaType') || document.getElementById('visaTypeSelect')?.value || '';

    if (!getVal('destinationCountry')) errors.push('Step 4: Select destination country');
    if (!visaType) errors.push('Step 4: Select visa type');
    if (!getVal('surnames')) errors.push('Step 1: Enter surnames');
    if (!getVal('givenNames')) errors.push('Step 1: Enter given names');
    if (!getVal('dob')) errors.push('Step 1: Enter date of birth');
    if (!getVal('nationality')) errors.push('Step 1: Enter nationality');
    if (!getVal('email')) errors.push('Step 1: Enter email address');
    if (!getVal('phonePrimary')) errors.push('Step 1: Enter primary phone number');
    if (!getVal('docNumber')) errors.push('Step 2: Enter passport document number');
    if (!getVal('dateOfIssue')) errors.push('Step 2: Enter passport date of issue');
    if (!getVal('expiryDate')) errors.push('Step 2: Enter passport expiry date');
    if (!getVal('embassyLocation')) errors.push('Step 4: Select embassy / consulate location');
    if (!getVal('tripPurpose')) errors.push('Step 4: Enter purpose of trip');

    const passportUploaded = !!(document.getElementById('fileInput')?.files?.length) || document.getElementById('docInputPassport')?.files?.length;
    if (!passportUploaded) errors.push('Step 5: Upload passport photograph');

    const visaDocs = VISA_DOCS[visaType] || VISA_DOCS.Other || [];
    visaDocs.forEach((d) => {
      const docIds = Object.keys(window.docFiles || {}).filter((k) => k.startsWith(`visa-${d.id}-`));
      let hasFiles = docIds.some((id) => (window.docFiles[id]?.length || 0) > 0);
      const rows = document.querySelectorAll(`#doc-visa-specific-list [data-doc-id*="visa-${d.id}-"]`);
      let isConfirmed = false;
      rows.forEach((row) => {
        const id = row.dataset?.docId;
        if ((window.docFiles || {})[id]?.length > 0) hasFiles = true;
        if (row.querySelector('.doc-check')?.checked) isConfirmed = true;
      });
      if (!hasFiles && !isConfirmed) {
        errors.push(`Step 5: Provide or confirm "${d.label}" (required for ${VISA_TYPE_LABELS[visaType] || visaType})`);
      }
    });

    return { valid: errors.length === 0, errors };
  }

  // Build intake payload from form
  function buildIntakePayload() {
    const cb = (sel) => {
      const el = document.querySelector(`[data-review="${sel}"]`);
      return el?.checked ?? false;
    };
    const travelRows = Array.from(document.querySelectorAll('#travelTableBody tr[data-review-row="travel"]')).map((tr) => {
      const cell = (s) => tr.querySelector(`[data-review-cell="${s}"]`)?.value?.trim?.() || tr.querySelector(`[data-review-cell="${s}"]`)?.textContent?.trim?.() || '';
      return { country: cell('country'), date: cell('date'), purpose: cell('purpose'), duration: cell('duration') };
    }).filter((r) => r.country || r.date || r.purpose);
    const workRows = Array.from(document.querySelectorAll('.work-row')).map((row) => ({
      employmentType: row.querySelector('[data-review-work="employmentType"]')?.value?.trim?.() || '',
      name: row.querySelector('[data-review-work="name"]')?.value?.trim() || '',
      startDate: row.querySelector('[data-review-work="startDate"]')?.value || '',
      salary: row.querySelector('[data-review-work="salary"]')?.value?.trim() || '',
    })).filter((r) => r.name || r.employmentType);
    const income = workRows.reduce((sum, r) => sum + (parseFloat(r.salary) || 0), 0) || parseFloat(getVal('income')) || 0;
    const refusal = document.querySelector('input[name="refusal"]:checked');
    return {
      identity: {
        surnames: getVal('surnames'), givenNames: getVal('givenNames'), fullNameAlt: getVal('fullNameAlt'),
        telecodeName: getVal('telecodeName'), alias: getVal('alias'), sex: getVal('sex'), dob: getVal('dob'),
        placeOfBirth: getVal('placeOfBirth'), countryOfBirth: getVal('countryOfBirth'), nationality: getVal('nationality'),
        secondaryCitizenship: getVal('secondaryCitizenship'), nationalId: getVal('nationalId'), maritalStatus: getVal('maritalStatus'),
        homeAddress: getVal('homeAddress'), phonePrimary: getVal('phonePrimary'), phoneSecondary: getVal('phoneSecondary'),
        phoneWork: getVal('phoneWork'), email: getVal('email'),
        passportType: getVal('passportType'), docNumber: getVal('docNumber'), passportBookNumber: getVal('passportBookNumber'),
        issuingCountry: getVal('issuingCountry'), passportIssuePlace: getVal('passportIssuePlace'),
        dateOfIssue: getVal('dateOfIssue'), expiryDate: getVal('expiryDate'),
      },
      travel: {
        destinationCountry: getVal('destinationCountry'), visaType: getVal('visaType'), embassyLocation: getVal('embassyLocation'),
        residenceState: getVal('residenceState'), tripPurpose: getVal('tripPurpose'), specificPlans: getVal('specificPlans'),
        arrivalDate: getVal('arrivalDate'), lengthOfStay: parseInt(getVal('lengthOfStay'), 10) || 0, stayAddress: getVal('stayAddress'),
        tripPayer: getVal('tripPayer'), contactName: getVal('contactName'), contactOrg: getVal('contactOrg'),
        contactRelationship: getVal('contactRelationship'), contactPhone: getVal('contactPhone'), contactAddress: getVal('contactAddress'),
        travel_history: travelRows, visaRefusal: refusal?.value || 'no', refusalExplanation: getVal('refusalExplanation'),
      },
      financial: {
        employmentType: workRows[0]?.employmentType || getVal('employmentType'),
        employerName: workRows[0]?.name || getVal('employerName'),
        income: income || parseFloat(getVal('income')) || 0,
        balance: parseFloat(getVal('balance')) || 0,
        bank_statement_months: parseInt(getVal('bank_statement_months'), 10) || 6,
        employment_tenure_years: parseFloat(getVal('employment_tenure_years')) || 0,
        property_ownership: cb('tieResidential') || getVal('property_ownership') === 'yes',
        dependent_count: parseInt(getVal('dependent_count'), 10) || 0,
      },
      home_ties: {
        spouseName: getVal('spouseName'), spouseDob: getVal('spouseDob'), spouseCitizenship: getVal('spouseCitizenship'),
        parent1Name: getVal('parent1Name'), parent2Name: getVal('parent2Name'), immediateRelatives: getVal('immediateRelatives'),
        tiesStatement: getVal('tiesStatement'),
        tieResidential: cb('tieResidential'), tieCommercial: cb('tieCommercial'), tieBusinessLicense: cb('tieBusinessLicense'),
        tieEmployment: cb('tieEmployment'), tieDependentParents: cb('tieDependentParents'), tieSpouseChildren: cb('tieSpouseChildren'),
      },
      documents: {
        proofOfFunds: !!(document.getElementById('docInputProofOfFunds')?.files?.length) || window.docFiles?.proofOfFunds?.length,
        employmentLetter: !!(document.getElementById('docInputEmployment')?.files?.length) || window.docFiles?.employmentLetter?.length,
        passport_uploaded: !!(document.getElementById('fileInput')?.files?.length) || document.getElementById('docInputPassport')?.files?.length,
        bank_statement_uploaded: !!(document.getElementById('docInputProofOfFunds')?.files?.length),
      },
    };
  }

  // Final Submit -> Success (POST to intake API)
  document.querySelector('.btn-final-submit')?.addEventListener('click', async () => {
    const applicantToken = sessionStorage.getItem('visaintel_access_link_token');
    if (!applicantToken) return;
    const validation = validateSubmission();
    if (!validation.valid) return;
    const btn = document.querySelector('.btn-final-submit');
    if (btn) { btn.disabled = true; btn.textContent = 'Submitting…'; }
    const apiBase = window.VISAINTEL_API_URL || '';
    try {
      const payload = buildIntakePayload();
      const res = await fetch(`${apiBase}/api/intake/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, token: applicantToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        sessionStorage.removeItem('visaintel_access_link_token');
        sessionStorage.removeItem('visaintel_access_link_expires');
        goToStep(7);
      } else {
        throw new Error(data.message || data.error || 'Submission failed');
      }
    } catch (_) {}
    finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Submit Application'; }
    }
  });

  // Add Platform (Step 1)
  const platformTemplate = `
    <div class="flex flex-wrap md:flex-nowrap gap-4 items-end platform-row">
      <label class="flex flex-col gap-2 w-full md:w-1/3">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Platform</span>
        <select class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" data-review-platform="platform">
          <option>LinkedIn</option>
          <option>X (Twitter)</option>
          <option>Facebook</option>
          <option>Instagram</option>
          <option>GitHub</option>
          <option>Other</option>
        </select>
      </label>
      <label class="flex flex-col gap-2 w-full md:flex-1">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Identifier / Handle</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" placeholder="@username or profile URL" type="text" data-review-platform="handle"/>
      </label>
      <button type="button" class="btn-remove-platform flex size-11 items-center justify-center rounded-lg bg-slate-100 text-slate-400 hover:text-red-500 transition-colors">
        <span class="material-symbols-outlined text-xl">delete</span>
      </button>
    </div>
  `;
  document.getElementById('btnAddPlatform')?.addEventListener('click', () => {
    const container = document.getElementById('social-media-container');
    if (container) {
      const div = document.createElement('div');
      div.innerHTML = platformTemplate.trim();
      container.appendChild(div.firstChild);
      div.firstChild?.querySelector('.btn-remove-platform')?.addEventListener('click', function () {
        this.closest('.platform-row')?.remove();
      });
    }
  });

  document.querySelectorAll('.btn-remove-platform').forEach((btn) => {
    btn.addEventListener('click', function () {
      this.closest('.platform-row')?.remove();
    });
  });

  // Work template
  const workTemplate = `
    <div class="work-row flex flex-wrap gap-4 items-end p-4 rounded-lg border border-primary/10 bg-background-light/50">
      <label class="flex flex-col gap-2 w-full md:w-48">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Employment Type</span>
        <select class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" data-review-work="employmentType">
          <option value="">Select</option>
          <option>Employed</option>
          <option>Self-employed</option>
          <option>Business Person</option>
          <option>Hybrid (Both)</option>
        </select>
      </label>
      <label class="flex flex-col gap-2 flex-1 min-w-[180px]">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Employer Name</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" placeholder="Employer name" type="text" data-review-work="name"/>
      </label>
      <label class="flex flex-col gap-2 w-full md:w-36">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Start Date</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" type="date" data-review-work="startDate"/>
      </label>
      <label class="flex flex-col gap-2 w-full md:w-32">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Salary</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" placeholder="e.g. 150000" type="text" data-review-work="salary"/>
      </label>
      <button type="button" class="btn-remove-work flex size-11 items-center justify-center rounded-lg bg-slate-100 text-slate-400 hover:text-red-500 transition-colors shrink-0">
        <span class="material-symbols-outlined text-xl">delete</span>
      </button>
    </div>
  `;
  const educationTemplate = `
    <div class="education-row flex flex-wrap gap-4 items-end p-4 rounded-lg border border-primary/10 bg-background-light/50">
      <label class="flex flex-col gap-2 flex-1 min-w-[180px]">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">School / Institution</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" placeholder="School or university name" type="text" data-review-edu="name"/>
      </label>
      <label class="flex flex-col gap-2 w-full md:w-40">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Degree / Qualification</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" placeholder="e.g. B.Sc., MBA" type="text" data-review-edu="degree"/>
      </label>
      <label class="flex flex-col gap-2 w-full md:w-36">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Start Date</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" type="date" data-review-edu="startDate"/>
      </label>
      <label class="flex flex-col gap-2 w-full md:w-36">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">End Date</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" type="date" data-review-edu="endDate"/>
      </label>
      <button type="button" class="btn-remove-education flex size-11 items-center justify-center rounded-lg bg-slate-100 text-slate-400 hover:text-red-500 transition-colors shrink-0">
        <span class="material-symbols-outlined text-xl">delete</span>
      </button>
    </div>
  `;
  const trainingTemplate = `
    <div class="training-row flex flex-wrap gap-4 items-end p-4 rounded-lg border border-primary/10 bg-background-light/50">
      <label class="flex flex-col gap-2 flex-1 min-w-[180px]">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Training / Certification</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" placeholder="e.g. PMP, AWS Certified" type="text" data-review-train="name"/>
      </label>
      <label class="flex flex-col gap-2 flex-1 min-w-[180px]">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Institution / Provider</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" placeholder="Training provider" type="text" data-review-train="institution"/>
      </label>
      <label class="flex flex-col gap-2 w-full md:w-36">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Date</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary" type="date" data-review-train="date"/>
      </label>
      <button type="button" class="btn-remove-training flex size-11 items-center justify-center rounded-lg bg-slate-100 text-slate-400 hover:text-red-500 transition-colors shrink-0">
        <span class="material-symbols-outlined text-xl">delete</span>
      </button>
    </div>
  `;

  function addRow(containerId, template, rowClass, removeBtnClass) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const div = document.createElement('div');
    div.innerHTML = template.trim();
    const newRow = div.firstChild;
    container.appendChild(newRow);
    newRow.querySelector(`.${removeBtnClass}`)?.addEventListener('click', function () {
      this.closest(`.${rowClass}`)?.remove();
    });
  }

  document.getElementById('btnAddWork')?.addEventListener('click', () => addRow('work-container', workTemplate, 'work-row', 'btn-remove-work'));
  document.getElementById('btnAddEducation')?.addEventListener('click', () => addRow('education-container', educationTemplate, 'education-row', 'btn-remove-education'));
  document.getElementById('btnAddTraining')?.addEventListener('click', () => addRow('training-container', trainingTemplate, 'training-row', 'btn-remove-training'));

  document.querySelectorAll('.btn-remove-work').forEach((btn) => { btn.addEventListener('click', function () { this.closest('.work-row')?.remove(); }); });
  document.querySelectorAll('.btn-remove-education').forEach((btn) => { btn.addEventListener('click', function () { this.closest('.education-row')?.remove(); }); });
  document.querySelectorAll('.btn-remove-training').forEach((btn) => { btn.addEventListener('click', function () { this.closest('.training-row')?.remove(); }); });

  // Document upload (Step 5)
  const DOC_TYPES = ['proofOfFunds', 'employmentLetter', 'consentLetter', 'legalGuardianship', 'familyGroupPhotos', 'birthCertificate', 'siblingProof', 'marriageCertificate', 'parentalConsent', 'businessCAC', 'propertyAssets'];
  window.docFiles = window.docFiles || { bank: [], employment: [], proofOfFunds: [], employmentLetter: [], consentLetter: [], legalGuardianship: [], familyGroupPhotos: [], birthCertificate: [], siblingProof: [], marriageCertificate: [], parentalConsent: [], businessCAC: [], propertyAssets: [] };

  const VISA_DOCS = {
    B2: [{ id: 'itinerary', label: 'Itinerary', desc: 'Day-by-day plan of what you intend to see' }, { id: 'hotel', label: 'Hotel / Accommodation', desc: 'Bookings or letter from host' }, { id: 'socialTies', label: 'Social Ties', desc: 'Marriage certificate, proof of family household' }],
    B1: [{ id: 'invitationLetter', label: 'Invitation Letter', desc: 'From U.S. company: purpose, duration, who pays' }, { id: 'correspondence', label: 'Correspondence', desc: 'Emails/contracts showing business relationship' }, { id: 'professionalStanding', label: 'Professional Standing', desc: 'CAC or employer introduction letter' }],
    'B1-Conference': [{ id: 'conferenceReg', label: 'Conference Registration', desc: 'Proof of payment or invitation' }, { id: 'conferenceAgenda', label: 'Conference Agenda', desc: 'Schedule and speakers' }, { id: 'employerSupport', label: 'Employer Support Letter', desc: 'Why attendance benefits your role' }],
    'B1-Sports': [{ id: 'sportsInvitation', label: 'Sports Invitation', desc: 'From tournament organizers' }, { id: 'teamHistory', label: 'Team / Federation Proof', desc: 'Membership in Nigerian sports body' }, { id: 'i129', label: 'I-129 Petition (P-1)', desc: 'Required for professional athletes' }],
    F1: [{ id: 'i20', label: 'Form I-20', desc: 'Original signed from U.S. school' }, { id: 'sevis', label: 'SEVIS Fee Receipt', desc: 'Payment confirmation' }, { id: 'transcripts', label: 'Academic Transcripts / Diplomas', desc: 'Proof of enrollment' }],
    H1B: [{ id: 'i797', label: 'I-797 Approval Notice', desc: 'USCIS approval' }, { id: 'employerLetter', label: 'Employer Letter', desc: 'From destination employer, dated within last month' }],
    L1: [{ id: 'i797', label: 'I-797 Approval Notice', desc: 'USCIS approval' }, { id: 'employerLetter', label: 'Employer Letter', desc: 'From destination employer, dated within last month' }],
    O1: [{ id: 'i797', label: 'I-797 Approval Notice', desc: 'USCIS approval' }, { id: 'employerLetter', label: 'Employer Letter', desc: 'From destination employer, dated within last month' }],
    Medical: [{ id: 'medicalReports', label: 'Medical Reports', desc: 'From Nigerian doctor' }, { id: 'hospitalLetter', label: 'Hospital Letter (U.S.)', desc: 'Estimated cost and appointment' }],
    Family: [{ id: 'invitationLetter', label: 'Invitation Letter', desc: 'From host in destination' }, { id: 'hotel', label: 'Accommodation', desc: 'Where you will stay' }],
    Transit: [{ id: 'destinationVisa', label: 'Destination Country Visa', desc: 'Valid visa for final destination' }, { id: 'onwardTicket', label: 'Onward Flight Ticket', desc: 'Proof of onward travel within transit window' }],
    UK: [{ id: 'itinerary', label: 'Travel Plans', desc: 'Planned itinerary and accommodation' }, { id: 'proofOfFunds', label: 'Proof of Funds', desc: 'Bank statements showing sufficient funds' }, { id: 'employmentLetter', label: 'Employment Letter', desc: 'From employer confirming leave and return' }],
    'UK-Visitor': [{ id: 'itinerary', label: 'Travel Plans', desc: 'Planned itinerary and accommodation' }, { id: 'proofOfFunds', label: 'Proof of Funds', desc: 'Bank statements showing sufficient funds' }, { id: 'employmentLetter', label: 'Employment Letter', desc: 'From employer confirming leave and return' }],
    Other: [],
  };

  const VISA_TYPE_LABELS = { B2: 'Tourism (B2)', B1: 'Business Visit (B1)', 'B1-Conference': 'Conference (B1)', 'B1-Sports': 'Sports / Athletes (B1 or P)', F1: 'Student (F-1 / M-1)', H1B: 'Work (H-1B)', L1: 'Intracompany Transfer (L-1)', O1: 'Extraordinary Ability (O-1)', Medical: 'Medical', Family: 'Family', Transit: 'Transit', UK: 'UK Standard Visitor', Other: 'Other' };
  if (window.VISAINTEL_DESTINATIONS) {
    window.VISAINTEL_DESTINATIONS.list.forEach((c) => {
      c.visaTypes.forEach((v) => { if (!VISA_TYPE_LABELS[v.value]) VISA_TYPE_LABELS[v.value] = v.label; });
    });
  }

  function renderVisaSpecificDocs() {
    const visaType = document.querySelector('[data-review="visaType"]')?.value || document.getElementById('visaTypeSelect')?.value || '';
    const displayEl = document.getElementById('doc-visa-type-display');
    const listEl = document.getElementById('doc-visa-specific-list');
    if (displayEl) displayEl.textContent = visaType ? (VISA_TYPE_LABELS[visaType] || visaType) : '— Select in Step 4';
    if (!listEl) return;
    const docs = VISA_DOCS[visaType] || VISA_DOCS.Other || [];
    if (docs.length === 0) {
      listEl.innerHTML = '<p class="text-slate-500 text-sm italic">Select a visa type in Step 4 to see required documents.</p>';
      return;
    }
    listEl.innerHTML = docs.map((d, i) => {
      const id = `visa-${d.id}-${i}`;
      const inputId = `docInputVisa${i}`;
      window.docFiles[id] = window.docFiles[id] || [];
      return `
        <div class="doc-checklist-row flex flex-wrap items-start gap-4 p-4 rounded-xl border border-primary/10 bg-background-light/30" data-doc-id="${id}">
          <label class="flex items-start gap-3 cursor-pointer flex-1 min-w-[200px]">
            <input type="checkbox" class="doc-check mt-1 rounded border-slate-300 text-primary focus:ring-primary" data-doc="${id}">
            <div>
              <p class="font-bold text-slate-800">${d.label}</p>
              <p class="text-slate-500 text-xs mt-0.5">${d.desc}</p>
            </div>
          </label>
          <button type="button" class="btn-doc-add flex size-11 items-center justify-center rounded-lg bg-primary/20 text-primary hover:bg-primary hover:text-white transition-colors shrink-0" data-doc="${id}" data-input-id="${inputId}" title="Add file"><span class="material-symbols-outlined">upload_file</span></button>
          <input type="file" id="${inputId}" accept=".pdf,image/*" multiple class="hidden">
          <div class="w-full basis-full mt-2"><div class="doc-files-list flex flex-wrap gap-2" id="doc-files-${id}"></div></div>
        </div>
      `;
    }).join('');
    listEl.querySelectorAll('.btn-doc-add').forEach((btn) => {
      const docId = btn.dataset.doc;
      const input = document.getElementById(btn.dataset.inputId || '');
      if (input) {
        btn.onclick = () => input.click();
        input.onchange = () => {
          const files = Array.from(input.files || []);
          window.docFiles[docId] = window.docFiles[docId] || [];
          window.docFiles[docId].push(...files);
          input.value = '';
          renderDocFiles(docId, `doc-files-${docId}`);
          updateDocSummary();
        };
      }
    });
  }

  function updateDocStatus(docType) {
    const badge = document.getElementById(`doc-status-${docType}`);
    if (!badge) return;
    let count = 0;
    if (docType === 'passport') {
      const inp = document.getElementById('docInputPassport');
      count = inp?.files?.length || 0;
    } else {
      count = (window.docFiles[docType] || []).length;
    }
    badge.textContent = count > 0 ? 'UPLOADED' : 'MISSING';
    badge.className = 'doc-status-badge px-3 py-1 rounded-full text-xs font-bold uppercase shrink-0 ' +
      (count > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800');
    updateDocSummary();
  }

  function updateDocSummary() {
    const passportOk = document.getElementById('docInputPassport')?.files?.length > 0;
    const proofOk = (window.docFiles?.proofOfFunds?.length || 0) > 0;
    const empOk = (window.docFiles?.employmentLetter?.length || 0) > 0;
    const coreCount = [passportOk, proofOk, empOk].filter(Boolean).length;
    const otherCount = DOC_TYPES.filter((t) => t !== 'proofOfFunds' && t !== 'employmentLetter' && (window.docFiles?.[t]?.length || 0) > 0).length;
    const visaCount = Object.keys(window.docFiles || {}).filter((k) => k.startsWith('visa-') && (window.docFiles[k]?.length || 0) > 0).length;
    const additionalCount = (window.docAdditional || []).filter((r) => r.files?.length > 0).length;
    const total = coreCount + otherCount + visaCount + additionalCount;
    const totalPossible = 3 + DOC_TYPES.length - 2 + 5;
    const pct = Math.min(100, Math.round((total / Math.max(3, totalPossible)) * 100));
    const progressEl = document.getElementById('doc-summary-progress');
    const statusEl = document.getElementById('doc-summary-status');
    if (progressEl) progressEl.style.width = pct + '%';
    if (statusEl) {
      const txt = statusEl.querySelector('span');
      if (txt) txt.textContent = total + ' document(s) uploaded';
    }
  }

  function renderDocFiles(docType, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const files = window.docFiles[docType] || [];
    container.innerHTML = files.map((f, i) => `
      <span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs">
        <span class="material-symbols-outlined text-sm">description</span>
        ${f.name} (${(f.size / 1024).toFixed(1)} KB)
        <button type="button" class="btn-doc-remove text-slate-400 hover:text-red-500" data-doc="${docType}" data-i="${i}">
          <span class="material-symbols-outlined text-lg">delete</span>
        </button>
      </span>
    `).join('');
    container.querySelectorAll('.btn-doc-remove').forEach((btn) => {
      btn.addEventListener('click', function () {
        const t = this.dataset.doc;
        const i = parseInt(this.dataset.i, 10);
        if (window.docFiles[t]) window.docFiles[t].splice(i, 1);
        renderDocFiles(t, `doc-files-${t}`);
        const badge = document.getElementById(`doc-status-${t}`);
        if (badge) updateDocStatus(t);
        else updateDocSummary();
      });
    });
  }

  // Passport photo (single file)
  const docInputPassport = document.getElementById('docInputPassport');
  const docDropZonePassport = document.getElementById('docDropZonePassport');
  if (docInputPassport) {
    docInputPassport.addEventListener('change', () => {
      updateDocStatus('passport');
      const list = document.getElementById('doc-files-passport');
      if (list) {
        list.innerHTML = docInputPassport.files?.length
          ? `<span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs">
              <span class="material-symbols-outlined text-sm">check_circle</span>
              ${docInputPassport.files[0].name}
              <button type="button" class="btn-doc-remove-passport text-emerald-600 hover:text-red-500">
                <span class="material-symbols-outlined text-lg">delete</span>
              </button>
            </span>`
          : '';
        list.querySelector('.btn-doc-remove-passport')?.addEventListener('click', () => {
          docInputPassport.value = '';
          list.innerHTML = '';
          updateDocStatus('passport');
        });
      }
    });
  }
  document.querySelector('.btn-doc-add[data-doc="passport"]')?.addEventListener('click', () => docInputPassport?.click());
  if (docDropZonePassport) {
    docDropZonePassport.addEventListener('click', () => docInputPassport?.click());
    docDropZonePassport.addEventListener('dragover', (e) => { e.preventDefault(); docDropZonePassport.classList.add('border-primary'); });
    docDropZonePassport.addEventListener('dragleave', () => docDropZonePassport.classList.remove('border-primary'));
    docDropZonePassport.addEventListener('drop', (e) => {
      e.preventDefault();
      docDropZonePassport.classList.remove('border-primary');
      if (e.dataTransfer.files?.length && docInputPassport) {
        docInputPassport.files = e.dataTransfer.files;
        docInputPassport.dispatchEvent(new Event('change'));
      }
    });
  }

  // All document types (multiple files)
  const docTypeToInputId = {
    proofOfFunds: 'docInputProofOfFunds',
    employmentLetter: 'docInputEmploymentLetter',
    consentLetter: 'docInputConsentLetter',
    legalGuardianship: 'docInputLegalGuardianship',
    familyGroupPhotos: 'docInputFamilyGroupPhotos',
    birthCertificate: 'docInputBirthCertificate',
    siblingProof: 'docInputSiblingProof',
    marriageCertificate: 'docInputMarriageCertificate',
    parentalConsent: 'docInputParentalConsent',
    businessCAC: 'docInputBusinessCAC',
    propertyAssets: 'docInputPropertyAssets',
  };
  Object.entries(docTypeToInputId).forEach(([docType, inputId]) => {
    const btn = document.querySelector(`.btn-doc-add[data-doc="${docType}"]`);
    const input = document.getElementById(inputId);
    if (btn && input) {
      btn.addEventListener('click', () => input.click());
      input.addEventListener('change', () => {
        const files = Array.from(input.files || []);
        window.docFiles[docType] = window.docFiles[docType] || [];
        window.docFiles[docType].push(...files);
        input.value = '';
        renderDocFiles(docType, `doc-files-${docType}`);
        updateDocStatus(docType);
        updateDocSummary();
      });
    }
  });

  // Additional documents (title + file per row)
  window.docAdditional = window.docAdditional || [];

  const additionalDocTemplate = `
    <div class="additional-doc-row flex flex-wrap items-start gap-4 p-4 rounded-lg border border-primary/10 bg-background-light/30">
      <label class="flex flex-col gap-2 w-full md:w-56 shrink-0">
        <span class="text-slate-700 text-[10px] font-black uppercase tracking-widest">Document Type</span>
        <select class="additional-doc-title w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary">
          <option value="">Select document type</option>
          <option>Invitation Letter</option>
          <option>Hotel / Accommodation</option>
          <option>Travel Itinerary</option>
          <option>Conference Registration</option>
          <option>Conference Agenda</option>
          <option>Employer Support Letter</option>
          <option>Form I-20 (Student)</option>
          <option>SEVIS Fee Receipt</option>
          <option>Academic Transcripts</option>
          <option>I-797 Approval Notice</option>
          <option>Employer Letter (destination)</option>
          <option>Medical Reports</option>
          <option>Hospital Letter (U.S.)</option>
          <option>Sports Invitation / Team Letter</option>
          <option>I-129 Petition (P-1)</option>
          <option>Tax Returns</option>
          <option>Corporate Bank Statements</option>
          <option>Sibling Proof</option>
          <option>Other</option>
        </select>
      </label>
      <div class="flex items-center gap-2 shrink-0">
        <button type="button" class="btn-additional-doc-add flex size-11 items-center justify-center rounded-lg bg-primary/20 text-primary hover:bg-primary hover:text-white transition-colors" title="Add file">
          <span class="material-symbols-outlined">upload_file</span>
        </button>
        <input type="file" class="additional-doc-input hidden" accept=".pdf,image/*" multiple>
      </div>
      <div class="doc-files-list flex flex-wrap gap-2 flex-1 min-w-[200px]" data-files></div>
      <button type="button" class="btn-remove-additional-doc flex size-11 items-center justify-center rounded-lg bg-slate-100 text-slate-400 hover:text-red-500 transition-colors shrink-0" title="Remove">
        <span class="material-symbols-outlined text-xl">delete</span>
      </button>
    </div>
  `;

  function getRowIndex(row) {
    const container = document.getElementById('additional-docs-container');
    if (!container) return -1;
    return Array.from(container.querySelectorAll('.additional-doc-row')).indexOf(row);
  }

  function renderAdditionalDocFiles(row) {
    const idx = getRowIndex(row);
    if (idx < 0 || !window.docAdditional[idx]) return;
    const entry = window.docAdditional[idx];
    const container = row.querySelector('[data-files]');
    if (!container) return;
    container.innerHTML = entry.files.map((f, i) => `
      <span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs">
        <span class="material-symbols-outlined text-sm">description</span>
        ${f.name} (${(f.size / 1024).toFixed(1)} KB)
        <button type="button" class="btn-additional-file-remove text-slate-400 hover:text-red-500" data-i="${i}">
          <span class="material-symbols-outlined text-lg">delete</span>
        </button>
      </span>
    `).join('');
  }

  const additionalContainer = document.getElementById('additional-docs-container');
  if (additionalContainer) {
    additionalContainer.addEventListener('click', (e) => {
      const addBtn = e.target.closest('.btn-additional-doc-add');
      const removeRowBtn = e.target.closest('.btn-remove-additional-doc');
      const removeFileBtn = e.target.closest('.btn-additional-file-remove');
      if (addBtn) {
        const row = addBtn.closest('.additional-doc-row');
        row?.querySelector('.additional-doc-input')?.click();
      } else if (removeRowBtn) {
        const row = removeRowBtn.closest('.additional-doc-row');
        const idx = getRowIndex(row);
        if (idx >= 0) {
          window.docAdditional.splice(idx, 1);
          row.remove();
        }
      } else if (removeFileBtn) {
        const row = removeFileBtn.closest('.additional-doc-row');
        const idx = getRowIndex(row);
        const fi = parseInt(removeFileBtn.dataset.i, 10);
        if (idx >= 0 && window.docAdditional[idx]) {
          window.docAdditional[idx].files.splice(fi, 1);
          renderAdditionalDocFiles(row);
        }
      }
    });
    additionalContainer.addEventListener('change', (e) => {
      const row = e.target.closest('.additional-doc-row');
      const idx = getRowIndex(row);
      if (idx < 0) return;
      if (e.target.classList.contains('additional-doc-input')) {
        const files = Array.from(e.target.files || []);
        if (!window.docAdditional[idx]) window.docAdditional[idx] = { title: row.querySelector('.additional-doc-title')?.value || '', files: [] };
        window.docAdditional[idx].files.push(...files);
        e.target.value = '';
        renderAdditionalDocFiles(row);
      } else if (e.target.classList.contains('additional-doc-title')) {
        if (window.docAdditional[idx]) window.docAdditional[idx].title = e.target.value || '';
      }
    });
  }

  document.querySelectorAll('.additional-doc-row').forEach((row) => {
    const title = row.querySelector('.additional-doc-title')?.value || '';
    window.docAdditional.push({ title, files: [] });
  });

  document.getElementById('btnAddAdditionalDoc')?.addEventListener('click', () => {
    const container = document.getElementById('additional-docs-container');
    if (!container) return;
    const div = document.createElement('div');
    div.innerHTML = additionalDocTemplate.trim();
    container.appendChild(div.firstChild);
    window.docAdditional.push({ title: '', files: [] });
  });

  // File upload (Step 2)
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  document.querySelector('.btn-select-file')?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', (e) => {
    if (e.target.files?.length) {
      const file = e.target.files[0];
      if (dropZone) {
        dropZone.querySelector('h4').textContent = file.name;
        dropZone.classList.add('border-primary', 'bg-primary/5');
      }
    }
  });
  if (dropZone) {
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('border-primary'); });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('border-primary'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('border-primary');
      if (e.dataTransfer.files?.length) {
        fileInput.files = e.dataTransfer.files;
        fileInput.dispatchEvent(new Event('change'));
      }
    });
  }

  // Travel companions (Step 4)
  const companionTemplate = `
    <div class="companion-row p-4 rounded-xl border border-primary/10 bg-background-light/30 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
      <label class="flex flex-col gap-2 md:col-span-4">
        <span class="text-slate-700 text-xs font-bold uppercase tracking-wider">Full name</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary focus:ring-1 focus:ring-primary" placeholder="As on passport" type="text" data-review-companion="name"/>
      </label>
      <label class="flex flex-col gap-2 md:col-span-3">
        <span class="text-slate-700 text-xs font-bold uppercase tracking-wider">Relationship</span>
        <select class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary focus:ring-1 focus:ring-primary" data-review-companion="relationship">
          <option value="">Select</option>
          <option>Spouse</option>
          <option>Child</option>
          <option>Nephew</option>
          <option>Parent</option>
          <option>Sibling</option>
          <option>Friend</option>
          <option>Colleague</option>
          <option>Other</option>
        </select>
      </label>
      <label class="flex flex-col gap-2 md:col-span-2">
        <span class="text-slate-700 text-xs font-bold uppercase tracking-wider">Age</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary focus:ring-1 focus:ring-primary" placeholder="—" type="number" min="0" max="120" data-review-companion="age"/>
      </label>
      <label class="flex flex-col gap-2 md:col-span-2">
        <span class="text-slate-700 text-xs font-bold uppercase tracking-wider">Passport no.</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm font-mono focus:border-primary focus:ring-1 focus:ring-primary" placeholder="Optional" type="text" data-review-companion="passport"/>
      </label>
      <div class="md:col-span-1 flex justify-end">
        <button type="button" class="btn-remove-companion flex size-11 items-center justify-center rounded-lg bg-slate-100 text-slate-400 hover:text-red-500 transition-colors shrink-0">
          <span class="material-symbols-outlined text-xl">delete</span>
        </button>
      </div>
    </div>
  `;
  const visaTemplate = `
    <div class="visa-row p-4 rounded-xl border border-primary/10 bg-background-light/30 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
      <label class="flex flex-col gap-2 md:col-span-3">
        <span class="text-slate-700 text-xs font-bold uppercase tracking-wider">Country</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary focus:ring-1 focus:ring-primary" placeholder="e.g. United Kingdom" type="text" data-review-visa="country"/>
      </label>
      <label class="flex flex-col gap-2 md:col-span-3">
        <span class="text-slate-700 text-xs font-bold uppercase tracking-wider">Visa number</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm font-mono focus:border-primary focus:ring-1 focus:ring-primary" placeholder="Visa reference" type="text" data-review-visa="number"/>
      </label>
      <label class="flex flex-col gap-2 md:col-span-2">
        <span class="text-slate-700 text-xs font-bold uppercase tracking-wider">Date issued</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary focus:ring-1 focus:ring-primary" type="date" data-review-visa="dateIssued"/>
      </label>
      <label class="flex flex-col gap-2 md:col-span-2">
        <span class="text-slate-700 text-xs font-bold uppercase tracking-wider">Expiry</span>
        <input class="w-full rounded-lg border border-slate-200 bg-background-light h-11 px-4 text-sm focus:border-primary focus:ring-1 focus:ring-primary" type="date" data-review-visa="expiry"/>
      </label>
      <div class="md:col-span-1 flex justify-end">
        <button type="button" class="btn-remove-visa flex size-11 items-center justify-center rounded-lg bg-slate-100 text-slate-400 hover:text-red-500 transition-colors shrink-0">
          <span class="material-symbols-outlined text-xl">delete</span>
        </button>
      </div>
    </div>
  `;
  const travelRowTemplate = `
    <tr class="hover:bg-primary/5 transition-colors" data-review-row="travel">
      <td class="px-6 py-4"><input class="w-full rounded border border-slate-200 bg-background-light py-2 px-3 text-sm focus:border-primary focus:ring-1 focus:ring-primary" placeholder="Country" type="text" data-review-cell="country"/></td>
      <td class="px-6 py-4"><input class="w-full rounded border border-slate-200 bg-background-light py-2 px-3 text-sm focus:border-primary focus:ring-1 focus:ring-primary" type="date" data-review-cell="date"/></td>
      <td class="px-6 py-4"><input class="w-full rounded border border-slate-200 bg-background-light py-2 px-3 text-sm focus:border-primary focus:ring-1 focus:ring-primary" placeholder="Purpose" type="text" data-review-cell="purpose"/></td>
      <td class="px-6 py-4"><input class="w-full rounded border border-slate-200 bg-background-light py-2 px-3 text-sm font-mono focus:border-primary focus:ring-1 focus:ring-primary" placeholder="Days" type="number" min="1" data-review-cell="duration"/></td>
      <td class="px-6 py-4 text-right">
        <button type="button" class="btn-remove-travel text-slate-400 hover:text-red-500 transition-colors"><span class="material-symbols-outlined">delete</span></button>
      </td>
    </tr>
  `;
  document.querySelector('.btn-add-companion')?.addEventListener('click', () => {
    const container = document.getElementById('companions-container');
    if (!container) return;
    const div = document.createElement('div');
    div.innerHTML = companionTemplate.trim();
    container.appendChild(div.firstChild);
    container.lastElementChild?.querySelector('.btn-remove-companion')?.addEventListener('click', function () {
      this.closest('.companion-row')?.remove();
    });
  });
  document.querySelectorAll('.btn-remove-companion').forEach((btn) => {
    btn.addEventListener('click', function () { this.closest('.companion-row')?.remove(); });
  });
  document.querySelector('.btn-add-visa')?.addEventListener('click', () => {
    const container = document.getElementById('visa-history-container');
    if (!container) return;
    const div = document.createElement('div');
    div.innerHTML = visaTemplate.trim();
    container.appendChild(div.firstChild);
    container.lastElementChild?.querySelector('.btn-remove-visa')?.addEventListener('click', function () {
      this.closest('.visa-row')?.remove();
    });
  });
  document.querySelectorAll('.btn-remove-visa').forEach((btn) => {
    btn.addEventListener('click', function () { this.closest('.visa-row')?.remove(); });
  });
  document.querySelector('.btn-add-travel')?.addEventListener('click', () => {
    const tbody = document.getElementById('travelTableBody');
    if (!tbody) return;
    const temp = document.createElement('tbody');
    temp.innerHTML = travelRowTemplate.trim();
    const newTr = temp.querySelector('tr');
    if (newTr) {
      tbody.appendChild(newTr);
      newTr.querySelector('.btn-remove-travel')?.addEventListener('click', function () {
        this.closest('tr')?.remove();
      });
    }
  });
  document.querySelectorAll('.btn-remove-travel').forEach((btn) => {
    btn.addEventListener('click', function () { this.closest('tr')?.remove(); });
  });

  // Security YES/NO (Step 4)
  document.querySelectorAll('.btn-security').forEach((btn) => {
    btn.addEventListener('click', function () {
      const q = this.dataset.q;
      const val = this.dataset.val;
      const siblings = this.closest('div')?.querySelectorAll(`[data-q="${q}"]`);
      siblings?.forEach((b) => {
        b.classList.remove('bg-primary', 'text-white');
        b.classList.add('border', 'border-primary/30');
        if (b.dataset.val === val) {
          b.classList.add('bg-primary', 'text-white');
          b.classList.remove('border');
        }
      });
    });
  });

  // Save Draft (placeholder)
  document.querySelectorAll('.btn-save-draft').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('visaintel_assessment_draft', JSON.stringify({ step: currentStep, savedAt: new Date().toISOString() }));
      }
    });
  });

  // Populate destination country + visa type from shared config; filter visa types by selected country
  function initDestinationSelects() {
    const cfg = window.VISAINTEL_DESTINATIONS;
    if (!cfg) return;
    const countrySelect = document.getElementById('destinationCountrySelect') || document.querySelector('[data-review="destinationCountry"]');
    const visaSelect = document.getElementById('visaTypeSelect');
    if (!countrySelect || !visaSelect) return;

    countrySelect.innerHTML = '<option value="">Select country</option>' +
      cfg.list.map((c) => `<option value="${c.name}">${c.name}</option>`).join('');

    function updateVisaTypes() {
      const formValue = countrySelect.value?.trim();
      const code = cfg.formValueToCode(formValue) || formValue;
      visaSelect.innerHTML = '<option value="">Select visa type</option>';
      if (!formValue) {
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

    countrySelect.addEventListener('change', () => {
      updateVisaTypes();
      updateDestinationHeader();
    });
    visaSelect.addEventListener('change', updateDestinationHeader);
    updateVisaTypes();
  }
  initDestinationSelects();

  // Pre-fill Step 4 from access link params so header reflects destination
  const storedCountry = sessionStorage.getItem('visaintel_destination_country');
  const storedVisaType = sessionStorage.getItem('visaintel_visa_type');
  const cfg = window.VISAINTEL_DESTINATIONS;
  if (storedCountry) {
    const destSelect = document.getElementById('destinationCountrySelect') || document.querySelector('[data-review="destinationCountry"]');
    if (destSelect && cfg) {
      const target = cfg.codeToFormValue(storedCountry);
      const match = Array.from(destSelect.options).find((o) => o.value === target);
      if (match) {
        destSelect.value = match.value;
        const visaSelect = document.getElementById('visaTypeSelect');
        if (visaSelect) {
          const code = cfg.formValueToCode(target);
          visaSelect.innerHTML = '<option value="">Select visa type</option>' +
            cfg.getVisaTypesForCountry(code).map((v) => `<option value="${v.value}">${v.label}</option>`).join('');
          if (storedVisaType && visaSelect.querySelector(`option[value="${storedVisaType}"]`)) {
            visaSelect.value = storedVisaType;
          }
        }
      }
    }
  } else if (storedVisaType) {
    const visaSelect = document.getElementById('visaTypeSelect');
    if (visaSelect && visaSelect.querySelector(`option[value="${storedVisaType}"]`)) {
      visaSelect.value = storedVisaType;
    }
  }

  // Init
  goToStep(1);
})();
