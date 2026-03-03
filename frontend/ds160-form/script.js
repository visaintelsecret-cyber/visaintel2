/**
 * DS-160 Form — Step navigation, backend submit, country theming
 */
(function () {
  const apiBase = window.VISAINTEL_API_URL || '';
  const DEMO_DRAFT_KEY = 'visaintel_ds160_draft';
  const skipValidation = new URLSearchParams(window.location.search).get('e2e') === '1';

  const steps = document.querySelectorAll('.ds160-step');
  let currentStep = 1;
  let expectedSecurityAnswer = null;
  let expectedSecurityQuestion = null;

  function showValidationError(msg, errEl) {
    const el = errEl || document.querySelector('.ds160-step.active .ds160-step-validation-error') || document.querySelector('.ds160-step-validation-error');
    if (el) {
      el.textContent = msg;
      el.style.display = 'block';
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function hideValidationErrors() {
    document.querySelectorAll('.ds160-step-validation-error').forEach((el) => { el.style.display = 'none'; el.textContent = ''; });
    const e1 = document.getElementById('ds160GetStartedError');
    const e2 = document.getElementById('ds160SecurityError');
    if (e1) { e1.style.display = 'none'; e1.textContent = ''; }
    if (e2) { e2.style.display = 'none'; e2.textContent = ''; }
  }

  function getCountryCode() {
    const params = new URLSearchParams(window.location.search);
    const urlCountry = params.get('country');
    if (urlCountry) return String(urlCountry).toUpperCase().replace(/\s+/g, '');
    const stored = sessionStorage.getItem('visaintel_destination_country');
    if (stored) {
      const cfg = window.VISAINTEL_DESTINATIONS;
      return cfg ? (cfg.formValueToCode(stored) || stored).toUpperCase().replace(/\s+/g, '') : stored;
    }
    const locSelect = document.getElementById('locationSelect');
    const sel = locSelect?.options?.[locSelect.selectedIndex];
    if (sel?.value) {
      const cfg = window.VISAINTEL_DESTINATIONS;
      return cfg ? (cfg.formValueToCode(sel.text) || sel.value).toUpperCase().replace(/\s+/g, '') : sel.value;
    }
    return 'US';
  }

  function applyCountryTheme() {
    const code = getCountryCode();
    const cfg = window.VISAINTEL_DESTINATIONS;
    const bannerStyle = cfg?.getBannerStyle(code) || { bannerColor: '#1e3a5f', bannerColorDark: '#152a45', flagEmoji: '🇺🇸', logoText: 'US' };
    const headerCfg = cfg?.getHeaderConfig(code) || { agency: 'CONSULAR APPLICATION CENTER', sub: 'VISA ASSESSMENT' };

    const accent = bannerStyle.bannerColor || '#1e3a5f';
    const dark = bannerStyle.bannerColorDark || accent;
    document.documentElement.style.setProperty('--country-accent', accent);
    document.documentElement.style.setProperty('--country-accent-dark', dark);
    const m = accent.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
    if (m) {
      const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
      document.documentElement.style.setProperty('--country-accent-10', `rgba(${r},${g},${b},0.1)`);
      document.documentElement.style.setProperty('--country-accent-20', `rgba(${r},${g},${b},0.2)`);
    }

    const topBar = document.getElementById('ds160HeaderTop');
    const mainBar = document.getElementById('ds160HeaderMain');
    if (topBar) topBar.style.background = dark;
    if (mainBar) mainBar.style.background = `linear-gradient(90deg, ${dark} 0%, ${accent} 30%, ${accent} 70%, ${dark} 100%)`;

    const logoEl = document.getElementById('ds160HeaderLogo');
    if (logoEl) {
      if (bannerStyle.flagUrlSmall) {
        logoEl.innerHTML = `<img src="${bannerStyle.flagUrlSmall}" alt="" class="ds160-header-seal-img" loading="lazy">`;
      } else if (bannerStyle.logoText) {
        logoEl.innerHTML = `<span class="ds160-header-logo-text">${bannerStyle.logoText}</span>`;
      } else {
        logoEl.innerHTML = `<span class="ds160-header-logo-text">${bannerStyle.flagEmoji || '🌐'}</span>`;
      }
    }
    const agencyEl = document.getElementById('ds160HeaderAgency');
    const subEl = document.getElementById('ds160HeaderSub');
    if (agencyEl) agencyEl.textContent = headerCfg.agency;
    if (subEl) subEl.textContent = headerCfg.sub;

    const flagEl = document.getElementById('ds160HeaderFlag');
    if (flagEl) {
      if (bannerStyle.flagUrl) {
        flagEl.innerHTML = `<img src="${bannerStyle.flagUrl}" alt="" class="ds160-header-flag-img" loading="lazy">`;
      } else {
        flagEl.innerHTML = `<span class="ds160-header-flag-emoji">${bannerStyle.flagEmoji}</span>`;
      }
    }
    const sealEl = document.getElementById('ds160AppIdSeal');
    if (sealEl) {
      const sealText = cfg?.getSealText?.(code) || 'CONSULAR APPLICATION CENTER<br>VISA ASSESSMENT';
      sealEl.innerHTML = sealText;
    }
  }

  function updateVisaTypesForCountry(countryCode) {
    const cfg = window.VISAINTEL_DESTINATIONS;
    const visaSelect = document.getElementById('visaTypeSelect');
    if (!cfg || !visaSelect) return;
    const types = cfg.getVisaTypesForCountry(countryCode);
    const currentVal = visaSelect.value;
    visaSelect.innerHTML = '<option value="">SELECT ONE -</option>';
    types.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t.value;
      opt.textContent = t.label;
      visaSelect.appendChild(opt);
    });
    if (currentVal && types.some((t) => t.value === currentVal)) visaSelect.value = currentVal;
    else {
      const stored = sessionStorage.getItem('visaintel_visa_type');
      if (stored && types.some((t) => t.value === stored)) visaSelect.value = stored;
    }
    visaSelect.dispatchEvent(new Event('change'));
  }

  function updateLandingContent() {
    const cfg = window.VISAINTEL_DESTINATIONS;
    if (!cfg || !cfg.getLandingContent) return;
    const locSelect = document.getElementById('locationSelect');
    const visaSelect = document.getElementById('visaTypeSelect');
    const countryCode = locSelect?.value || 'US';
    const visaValue = visaSelect?.value || '';
    const content = cfg.getLandingContent(countryCode, visaValue);
    const title = content.pageTitle || (visaValue ? `${visaValue} Assessment` : 'Online Nonimmigrant Visa Application (DS-160)');
    document.querySelectorAll('.ds160-dynamic-title').forEach((el) => { el.textContent = title; });
    document.title = title;
    const subtitleEl = document.getElementById('ds160LandingSubtitle');
    if (subtitleEl) subtitleEl.textContent = content.pageSubtitle || 'Apply For a Nonimmigrant Visa';
    const welcomeEl = document.getElementById('ds160WelcomeIntro');
    if (welcomeEl) welcomeEl.textContent = content.welcomeIntro || '';
    const beforeTitleEl = document.getElementById('ds160BeforeYouStartTitle');
    if (beforeTitleEl) beforeTitleEl.textContent = content.beforeYouStartTitle || 'Important: Before You Start';
    const beforeListEl = document.getElementById('ds160BeforeYouStartList');
    if (beforeListEl && content.beforeYouStartItems && content.beforeYouStartItems.length) {
      beforeListEl.innerHTML = content.beforeYouStartItems.map((item) => `<li><a href="#">${item}</a></li>`).join('');
    }
    const disclaimerEl = document.getElementById('ds160AppDisclaimer');
    if (disclaimerEl) disclaimerEl.textContent = content.applicationDisclaimer || '';
    const perfEl = document.getElementById('ds160PerformanceNote');
    if (perfEl) perfEl.innerHTML = `<strong>${content.performanceNote || ''}</strong>`;
    const instructionsEl = document.getElementById('ds160GetStartedInstructions');
    if (instructionsEl) instructionsEl.textContent = content.getStartedInstructions || '';
    const linksEl = document.getElementById('ds160AdditionalInfoLinks');
    if (linksEl && content.additionalInfoLinks && content.additionalInfoLinks.length) {
      linksEl.innerHTML = content.additionalInfoLinks.map((l) => `<p>» <a href="${l.href || '#'}">${l.text}</a></p>`).join('');
    }
  }

  function populateCountrySelects() {
    const cfg = window.VISAINTEL_COUNTRIES;
    if (!cfg) return;
    const list = cfg.getCountries(true);
    document.querySelectorAll('.ds160-country-select[data-country-select]').forEach((sel) => {
      const currentVal = sel.value;
      if (sel.options.length <= 1) {
        sel.innerHTML = '<option value="">-SELECT-</option>';
        list.forEach((c) => {
          const opt = document.createElement('option');
          opt.value = c.name;
          opt.textContent = c.name;
          sel.appendChild(opt);
        });
        if (currentVal && list.some((c) => c.name === currentVal)) sel.value = currentVal;
      }
    });
  }

  // True when user arrived via access link with country+visa pre-set by admin (link is strictly tied to country+visa+token)
  function isLocationVisaLocked() {
    const token = sessionStorage.getItem('visaintel_access_link_token');
    const country = sessionStorage.getItem('visaintel_destination_country');
    const visaType = sessionStorage.getItem('visaintel_visa_type');
    return !!(token && (country || visaType));
  }

  function initLocationAndVisaSelects() {
    const cfg = window.VISAINTEL_DESTINATIONS;
    if (!cfg) return;
    const locSelect = document.getElementById('locationSelect');
    const visaSelect = document.getElementById('visaTypeSelect');
    const locked = isLocationVisaLocked();
    if (locSelect) {
      const countries = cfg.getCountries();
      countries.forEach((c) => {
        if (c.code && c.code !== 'Other') {
          const opt = document.createElement('option');
          opt.value = c.code;
          opt.textContent = c.name;
          locSelect.appendChild(opt);
        }
      });
      const stored = sessionStorage.getItem('visaintel_destination_country');
      const urlCountry = new URLSearchParams(window.location.search).get('country');
      // Normalize to country code (handles "United Kingdom" -> "UK", "UK" -> "UK")
      const preSelectCode = (urlCountry || stored) ? (cfg.formValueToCode(urlCountry || stored) || urlCountry || stored) : null;
      if (preSelectCode) {
        const match = Array.from(locSelect.options).find((o) => o.value === preSelectCode || cfg.formValueToCode(o.textContent) === preSelectCode);
        if (match) locSelect.value = match.value;
      }
      const countryCode = locSelect.value || preSelectCode || 'US';
      updateVisaTypesForCountry(countryCode);
      if (!locked) {
        locSelect.addEventListener('change', () => {
          const code = locSelect.value;
          if (code) sessionStorage.setItem('visaintel_destination_country', cfg?.codeToFormValue?.(code) || code);
          updateVisaTypesForCountry(code || 'US');
          applyCountryTheme();
          updateLandingContent();
        });
      } else {
        locSelect.disabled = true;
        locSelect.setAttribute('aria-readonly', 'true');
      }
    } else {
      updateVisaTypesForCountry('US');
    }
    if (visaSelect) {
      const urlVisa = new URLSearchParams(window.location.search).get('visaType');
      const storedVisa = sessionStorage.getItem('visaintel_visa_type') || urlVisa;
      if (storedVisa) {
        const match = Array.from(visaSelect.options).find((o) => o.value === storedVisa);
        if (match) visaSelect.value = match.value;
      }
      if (!locked) {
        visaSelect.addEventListener('change', () => {
          const val = visaSelect.value;
          if (val) sessionStorage.setItem('visaintel_visa_type', val);
          updateLandingContent();
        });
      } else {
        visaSelect.disabled = true;
        visaSelect.setAttribute('aria-readonly', 'true');
      }
    }
    if (locked && visaSelect && !document.querySelector('.ds160-locked-hint')) {
      const hint = document.createElement('p');
      hint.className = 'ds160-locked-hint';
      hint.style.cssText = 'font-size:0.85rem;color:#64748b;margin-top:0.5rem;';
      hint.textContent = 'Location and visa type are pre-selected for your application.';
      visaSelect.parentNode.insertBefore(hint, visaSelect.nextSibling);
    }
    updateLandingContent();
  }

  function goToStep(stepNum) {
    currentStep = stepNum;
    hideValidationErrors();
    if (stepNum === 2) {
      const hasStoredAnswer = expectedSecurityAnswer || sessionStorage.getItem('visaintel_security_answer');
      const hasStoredQuestion = expectedSecurityQuestion || sessionStorage.getItem('visaintel_security_question');
      const confirmGroup = document.getElementById('securityAnswerConfirmGroup');
      const answerInput = document.getElementById('securityAnswer');
      const questionSelect = document.getElementById('securityQuestion');
      if (confirmGroup) confirmGroup.style.display = hasStoredAnswer ? 'none' : '';
      if (answerInput) answerInput.placeholder = hasStoredAnswer ? 'Enter the answer you set in your first session' : 'Enter your answer';
      const lockedHint = document.getElementById('ds160SecurityQuestionLocked');
      if (questionSelect && hasStoredQuestion) {
        questionSelect.disabled = true;
        questionSelect.setAttribute('aria-readonly', 'true');
        if (!questionSelect.value && hasStoredQuestion) questionSelect.value = hasStoredQuestion;
        if (lockedHint) lockedHint.style.display = 'block';
      } else {
        if (questionSelect) { questionSelect.disabled = false; questionSelect.removeAttribute('aria-readonly'); }
        if (lockedHint) lockedHint.style.display = 'none';
      }
    }
    if (stepNum === 22) updateDocRequiredBadges();
    if (stepNum === 23) initSignCaptcha();
    updateNavButtonStates();
    steps.forEach((el) => {
      const n = parseInt(el.dataset.step, 10);
      el.classList.toggle('active', n === stepNum);
    });
    // Update tabs: COMPLETE (1-20), REVIEW (21), SIGN (22+)
    const tabComplete = document.getElementById('ds160TabComplete');
    const tabReview = document.getElementById('ds160TabReview');
    const tabSign = document.getElementById('ds160TabSign');
    if (tabComplete && tabReview && tabSign) {
      tabComplete.classList.remove('active', 'done');
      tabReview.classList.remove('active', 'done');
      tabSign.classList.remove('active', 'done');
      if (stepNum <= 20) {
        tabComplete.classList.add('active');
      } else if (stepNum === 21) {
        tabComplete.classList.add('done');
        tabReview.classList.add('active');
      } else {
        tabComplete.classList.add('done');
        tabReview.classList.add('done');
        tabSign.classList.add('active');
      }
    }
  }

  // Tab click handlers: COMPLETE -> step 3, REVIEW -> step 21, SIGN -> step 22 (respect maxAllowed)
  document.getElementById('ds160TabComplete')?.addEventListener('click', () => {
    const max = getMaxAllowedStep();
    if (max >= 3) goToStep(Math.min(20, max));
  });
  document.getElementById('ds160TabReview')?.addEventListener('click', () => {
    if (getMaxAllowedStep() >= 21) goToStep(21);
  });
  document.getElementById('ds160TabSign')?.addEventListener('click', () => {
    if (getMaxAllowedStep() >= 22) goToStep(22);
  });

  document.querySelectorAll('[data-next]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const next = parseInt(btn.dataset.next, 10);
      if (!next) return;

      // Step 1→2: Require location, visa type, and captcha (location/visa skipped when pre-set from access link)
      if (currentStep === 1 && next === 2 && !skipValidation) {
        const locked = isLocationVisaLocked();
        const loc = document.getElementById('locationSelect')?.value?.trim();
        const visa = document.getElementById('visaTypeSelect')?.value?.trim();
        const captcha = document.getElementById('captchaInput')?.value?.trim();
        const expectedCaptcha = document.getElementById('captchaImg')?.textContent?.trim();
        const errEl = document.getElementById('ds160GetStartedError');
        const errors = [];
        if (!locked) {
          if (!loc) errors.push('Select a location');
          if (!visa) errors.push('Select a visa type');
        }
        if (!captcha) errors.push('Enter the captcha code');
        else if (expectedCaptcha && captcha.toUpperCase() !== expectedCaptcha.toUpperCase()) errors.push('Captcha code is incorrect');
        if (errors.length) {
          showValidationError('Please fill all required entries: ' + errors.join('. '), errEl);
          return;
        }
        if (errEl) errEl.style.display = 'none';
        setLastSavedStep(1);
      }

      // Step 2→3: Require security question answer; validate against first-session question and answer when returning
      if (currentStep === 2 && next === 3 && !skipValidation) {
        const answer = document.getElementById('securityAnswer')?.value?.trim();
        const confirm = document.getElementById('securityAnswerConfirm')?.value?.trim();
        const selectedQuestion = document.getElementById('securityQuestion')?.value || '';
        const errEl = document.getElementById('ds160SecurityError');
        const storedAnswer = expectedSecurityAnswer || sessionStorage.getItem('visaintel_security_answer');
        const storedQuestion = expectedSecurityQuestion || sessionStorage.getItem('visaintel_security_question');
        if (!answer) {
          showValidationError('Please enter your answer.', errEl);
          return;
        }
        if (storedQuestion && selectedQuestion !== storedQuestion) {
          showValidationError('The security question must be the same as the one you chose in your first session. The application cannot proceed with a different question.', errEl);
          return;
        }
        if (storedAnswer) {
          if (answer !== storedAnswer) {
            showValidationError('Your answer does not match the one you set in your first session. The application cannot proceed. Please enter the correct answer.', errEl);
            return;
          }
        } else {
          if (!confirm) {
            showValidationError('Please confirm your answer.', errEl);
            return;
          }
          if (answer !== confirm) {
            showValidationError('Your answer and confirmation do not match. Please enter them exactly the same.', errEl);
            return;
          }
          sessionStorage.setItem('visaintel_security_answer', answer);
          sessionStorage.setItem('visaintel_security_question', selectedQuestion);
        }
        if (errEl) errEl.style.display = 'none';
        setLastSavedStep(2);
      }

      // Block sign step if required documents are missing (coming from document page step 22)
      if (currentStep === 22 && next === 23 && !skipValidation) {
        const skipDocValidation = new URLSearchParams(window.location.search).get('e2e') === '1';
        const err = skipDocValidation ? null : validateRequiredDocuments();
        if (err) {
          showValidationError(err);
          return;
        }
      }

      // Steps 3+: validate required fields before Next; notify user to fill all required entries
      if (currentStep >= 3 && next > currentStep && !skipValidation) {
        const stepValidation = validateStep(currentStep);
        if (!stepValidation.valid) {
          const msg = 'Please fill all required entries before proceeding: ' + (stepValidation.errors || []).join('; ');
          showValidationError(msg);
          return;
        }
      }

      // When token exists: save before Next; only proceed if save succeeds
      const token = sessionStorage.getItem('visaintel_access_link_token');
      if (token && next > currentStep && currentStep >= 3) {
        const saveBtn = document.querySelector('.ds160-btn-save');
        if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; }
        try {
          const payload = buildIntakePayload();
          const res = await fetch(`${apiBase}/api/intake/draft`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...payload, token }),
          });
          const data = await res.json().catch(() => ({}));
          if (saveBtn) { saveBtn.textContent = 'Save'; saveBtn.disabled = false; }
          if (!res.ok || !data.success) return;
          setLastSavedStep(currentStep);
        } catch (_) {
          if (saveBtn) { saveBtn.textContent = 'Save'; saveBtn.disabled = false; }
          return;
        }
      } else if (next > currentStep && currentStep >= 3) {
        setLastSavedStep(currentStep);
      }
      hideValidationErrors();

      // Block navigation to unfilled steps: user can only go to next when current step is filled and saved
      // Step 1→2 (START AN APPLICATION) is always allowed — no prior save needed
      const allowStep1Start = currentStep === 1 && next === 2;
      if (!skipValidation && !allowStep1Start) {
        const maxAllowed = getMaxAllowedStep();
        if (next > maxAllowed) return;
      }
      goToStep(next);
    });
  });

  function validateRequiredDocuments() {
    const visaType = document.getElementById('visaTypeSelect')?.value || '';
    const requiredSections = [];
    document.querySelectorAll('.ds160-doc-section[data-required-for]').forEach((section) => {
      let requiredFor;
      try { requiredFor = JSON.parse(section.dataset.requiredFor || '[]'); } catch { return; }
      if (requiredFor.length === 0) return;
      const applies = requiredFor.includes('all') || requiredFor.includes(visaType);
      if (!applies) return;
      const sectionId = section.dataset.docSection;
      const hasFile = section.querySelectorAll('.ds160-doc-row').some((row) => {
        const input = row.querySelector('.ds160-doc-input');
        return input && input.files && input.files.length > 0;
      });
      if (!hasFile) requiredSections.push(section.querySelector('.ds160-doc-section-title')?.textContent?.replace(/\s*\*Required\s*$/, '').trim() || sectionId);
    });
    if (requiredSections.length === 0) return null;
    return 'Please upload required documents before signing: ' + requiredSections.join(', ');
  }

  function updateDocRequiredBadges() {
    const visaType = document.getElementById('visaTypeSelect')?.value || '';
    document.querySelectorAll('.ds160-doc-section[data-required-for]').forEach((section) => {
      let requiredFor;
      try { requiredFor = JSON.parse(section.dataset.requiredFor || '[]'); } catch { return; }
      const applies = requiredFor.includes('all') || requiredFor.includes(visaType);
      const badge = section.querySelector('.ds160-required-badge');
      if (badge) badge.style.display = applies ? 'inline' : 'none';
    });
  }
  document.getElementById('visaTypeSelect')?.addEventListener('change', updateDocRequiredBadges);

  document.querySelectorAll('[data-prev]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prev = parseInt(btn.dataset.prev, 10);
      if (prev) goToStep(prev);
    });
  });

  // Travel companions: show/hide section when Yes/No selected
  const companionsSection = document.getElementById('ds160CompanionsSection');
  const companionsYes = document.getElementById('travelCompanionsYes');
  const companionsNo = document.getElementById('travelCompanionsNo');
  if (companionsSection && companionsYes && companionsNo) {
    function toggleCompanionsSection() {
      const show = companionsYes.checked;
      companionsSection.style.display = show ? 'block' : 'none';
      if (show && companionsList && companionsList.children.length === 0) {
        addCompanionBtn?.click();
      }
    }
    companionsYes.addEventListener('change', toggleCompanionsSection);
    companionsNo.addEventListener('change', toggleCompanionsSection);
  }

  // Travel companions: Add/Remove person (matches assessment 5B flow)
  const companionsList = document.getElementById('ds160CompanionsList');
  const addCompanionBtn = document.getElementById('ds160AddCompanion');
  const companionRowTemplate = `
    <div class="ds160-companion-row">
      <div class="ds160-field-row">
        <label>Full Name (as on passport)</label>
        <input type="text" class="ds160-form-input" placeholder="Surname Given Names" name="companionName[]"/>
      </div>
      <div class="ds160-field-row">
        <label>Relationship</label>
        <select class="ds160-form-select" name="companionRelationship[]">
          <option value="">Select</option>
          <option>Spouse</option>
          <option>Child</option>
          <option>Parent</option>
          <option>Sibling</option>
          <option>Friend</option>
          <option>Colleague</option>
          <option>Other</option>
        </select>
      </div>
      <div class="ds160-field-row">
        <label>Age</label>
        <input type="number" class="ds160-form-input" min="0" max="120" placeholder="—" name="companionAge[]" style="max-width:80px"/>
      </div>
      <div class="ds160-field-row">
        <label>Passport No.</label>
        <input type="text" class="ds160-form-input" placeholder="Optional" name="companionPassport[]" style="max-width:140px"/>
      </div>
      <button type="button" class="ds160-btn-remove-companion" title="Remove">✕ Remove</button>
    </div>
  `;
  if (addCompanionBtn && companionsList) {
    addCompanionBtn.addEventListener('click', () => {
      const div = document.createElement('div');
      div.innerHTML = companionRowTemplate.trim();
      const row = div.firstChild;
      companionsList.appendChild(row);
      row.querySelector('.ds160-btn-remove-companion').addEventListener('click', function () {
        this.closest('.ds160-companion-row').remove();
      });
    });
    document.querySelectorAll('.ds160-btn-remove-companion').forEach((btn) => {
      btn.addEventListener('click', function () {
        this.closest('.ds160-companion-row')?.remove();
      });
    });
  }

  // Conditional fields: Other Names and Telecode — show input when Yes selected
  function updateConditionalFields() {
    document.querySelectorAll('.ds160-conditional-field[data-show-when][data-show-value]').forEach((el) => {
      const name = el.dataset.showWhen;
      const showVal = el.dataset.showValue;
      const radio = document.querySelector(`input[name="${name}"]:checked`);
      const val = radio?.value || '';
      el.style.display = val === showVal ? 'block' : 'none';
    });
  }
  document.querySelectorAll('input[name="otherNames"], input[name="telecode"]').forEach((r) => {
    r.addEventListener('change', updateConditionalFields);
  });
  updateConditionalFields();

  // Primary occupation: show Specify Other when OTHER selected
  const primaryOccupation = document.getElementById('primaryOccupation');
  const specifyOtherRow = document.getElementById('specifyOtherRow');
  if (primaryOccupation && specifyOtherRow) {
    primaryOccupation.addEventListener('change', () => {
      specifyOtherRow.style.display = primaryOccupation.value === 'OTHER' ? 'flex' : 'none';
      toggleVisaSpecificFields();
    });
  }

  // Visa-specific fields: show SEVIS/School when STUDENT, H1B employer when H1B
  function toggleVisaSpecificFields() {
    const visaType = document.getElementById('visaTypeSelect')?.value || '';
    const occupation = document.getElementById('primaryOccupation')?.value || '';
    const studentFields = document.querySelectorAll('.ds160-student-fields');
    const h1bFields = document.querySelectorAll('.ds160-h1b-fields');
    const showStudent = occupation === 'STUDENT' || visaType === 'F1' || visaType === 'J1';
    const showH1B = visaType === 'H1B';
    studentFields.forEach((el) => { el.style.display = showStudent ? 'flex' : 'none'; });
    h1bFields.forEach((el) => { el.style.display = showH1B ? 'flex' : 'none'; });
  }
  document.getElementById('visaTypeSelect')?.addEventListener('change', toggleVisaSpecificFields);
  document.getElementById('primaryOccupation')?.addEventListener('change', toggleVisaSpecificFields);

  // Add Another / Remove for languages and countries (DS-160 pattern)
  function initAddRemoveList(containerId, itemTemplate, onAdd) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.addEventListener('click', (e) => {
      const addBtn = e.target.closest('.ds160-add-another');
      const removeBtn = e.target.closest('.ds160-remove');
      if (addBtn) {
        e.preventDefault();
        const div = document.createElement('div');
        div.innerHTML = itemTemplate.trim();
        container.appendChild(div.firstChild);
        if (typeof onAdd === 'function') onAdd();
      } else if (removeBtn) {
        e.preventDefault();
        const item = removeBtn.closest('.ds160-add-remove-item');
        if (item && container.querySelectorAll('.ds160-add-remove-item').length > 1) item.remove();
      }
    });
  }
  const languageItemTemplate = `
    <div class="ds160-add-remove-item">
      <div class="ds160-field-row"><label>Language Name</label><input type="text" class="ds160-form-input" name="language[]" style="max-width:200px" placeholder="e.g., ENGLISH"></div>
      <div class="ds160-add-remove-links"><a href="#" class="ds160-add-another">+ Add Another</a> <a href="#" class="ds160-remove">- Remove</a></div>
    </div>
  `;
  const countryItemTemplate = `
    <div class="ds160-add-remove-item">
      <div class="ds160-field-row"><label>Country/Region</label><select class="ds160-form-select ds160-country-select" name="country[]" style="max-width:220px" data-country-select><option value="">-SELECT-</option></select></div>
      <div class="ds160-add-remove-links"><a href="#" class="ds160-add-another">+ Add Another</a> <a href="#" class="ds160-remove">- Remove</a></div>
    </div>
  `;
  initAddRemoveList('ds160LanguagesList', languageItemTemplate);
  initAddRemoveList('ds160CountriesList', countryItemTemplate, populateCountrySelects);
  const socialMediaItemTemplate = `
    <div class="ds160-add-remove-item">
      <div class="ds160-field-row"><label>Platform</label><select class="ds160-form-select" name="socialPlatform[]" style="max-width:180px"><option value="">Select</option><option>Facebook</option><option>Instagram</option><option>LinkedIn</option><option>Twitter/X</option><option>TikTok</option><option>YouTube</option><option>Other</option></select></div>
      <div class="ds160-field-row"><label>Username/Handle</label><input type="text" class="ds160-form-input" name="socialHandle[]" placeholder="e.g., @username" style="max-width:200px"></div>
      <div class="ds160-add-remove-links"><a href="#" class="ds160-add-another">+ Add</a> <a href="#" class="ds160-remove">− Remove</a></div>
    </div>
  `;
  initAddRemoveList('ds160SocialMediaList', socialMediaItemTemplate);

  // Countries list: show when "Yes" to traveled in last 5 years
  const countriesList = document.getElementById('ds160CountriesList');
  const countriesHeading = document.getElementById('ds160CountriesHeading');
  const countriesYes = document.getElementById('countriesTraveledYes');
  const countriesNo = document.getElementById('countriesTraveledNo');
  if (countriesList && countriesYes && countriesNo) {
    const show = () => { countriesList.style.display = 'block'; if (countriesHeading) countriesHeading.style.display = 'block'; };
    const hide = () => { countriesList.style.display = 'none'; if (countriesHeading) countriesHeading.style.display = 'none'; };
    countriesYes.addEventListener('change', show);
    countriesNo.addEventListener('change', hide);
  }

  // Crew Visa: show seagoing section when Yes
  const seagoingSection = document.getElementById('ds160SeagoingSection');
  const seagoingYes = document.getElementById('seagoingYes');
  const seagoingNo = document.getElementById('seagoingNo');
  if (seagoingSection && seagoingYes && seagoingNo) {
    seagoingYes.addEventListener('change', () => { seagoingSection.style.display = 'block'; });
    seagoingNo.addEventListener('change', () => { seagoingSection.style.display = 'none'; });
  }

  // Step validation: required fields per step (empty = no validation). User can only proceed when filled and saved.
  const STEP_REQUIRED = {
    3: ['surnames', 'givenNames', 'maritalStatus', 'dateOfBirth', 'birthCity', 'birthCountry'],
    4: ['nationality'],
    5: ['homeStreet1', 'homeCity', 'permanentResidentCountry', 'primaryPhone', 'email'],
    6: ['passportNumber', 'passportIssuingCountry'],
    7: ['travelPurpose', 'arrivalDay'],
    8: [], 9: [],
    10: ['contactName', 'contactPhone', 'contactEmail'],
    11: [], 12: ['primaryOccupation', 'employerName'],
    13: [], 14: [], 15: [], 16: [], 17: [], 18: [], 19: [], 20: [], 21: [], 22: [], 23: [],
  };
  function validateStep(stepNum) {
    const required = STEP_REQUIRED[stepNum];
    if (!required || required.length === 0) return { valid: true, errors: [] };
    const errors = [];
    required.forEach((name) => {
      const val = getFormVal(name);
      if (!val || !String(val).trim()) {
        const el = document.querySelector(`[name="${name}"]`);
        const label = el?.closest('.ds160-field-row')?.querySelector('label')?.textContent || name;
        errors.push(label ? `${label.replace(/[:*]/g, '').trim()} is required` : `Please complete ${name}`);
      }
    });
    return { valid: errors.length === 0, errors };
  }
  function getMaxAllowedStep() {
    const token = sessionStorage.getItem('visaintel_access_link_token');
    if (!token) return 24; // Demo: allow all
    const saved = parseInt(sessionStorage.getItem('visaintel_last_saved_step') || '0', 10);
    return Math.min(saved + 1, 24);
  }
  function setLastSavedStep(step) {
    const current = parseInt(sessionStorage.getItem('visaintel_last_saved_step') || '0', 10);
    if (step > current) sessionStorage.setItem('visaintel_last_saved_step', String(step));
  }

  // Disable Next when current step not saved (token users must save before continuing)
  function updateNavButtonStates() {
    if (skipValidation) return; // E2E: allow all navigation
    document.querySelectorAll('.ds160-step.active [data-next]').forEach((btn) => {
      const next = parseInt(btn.dataset.next, 10);
      const maxAllowed = getMaxAllowedStep();
      // Step 1→2 (START AN APPLICATION) is always allowed — no prior save needed
      const allowStep1Start = currentStep === 1 && next === 2;
      if (allowStep1Start || next <= maxAllowed) {
        btn.disabled = false;
        btn.title = '';
      } else {
        btn.disabled = true;
        btn.title = 'Please save your progress before continuing.';
      }
    });
  }

  // Form value helper
  function getFormVal(nameOrId) {
    const byName = document.querySelector(`[name="${nameOrId}"]`);
    const byId = document.getElementById(nameOrId);
    const el = byName || byId;
    if (!el) return '';
    if (el.tagName === 'SELECT') return el.options[el.selectedIndex]?.value ?? '';
    if (el.type === 'radio' || el.type === 'checkbox') return document.querySelector(`[name="${el.name}"]:checked`)?.value ?? '';
    return (el.value ?? '').trim();
  }
  function getFormVals(name) {
    return Array.from(document.querySelectorAll(`[name="${name}"]`)).map((el) => (el.value ?? '').trim()).filter(Boolean);
  }
  function collectAllNamed() {
    const o = {};
    document.querySelectorAll('[name]').forEach((el) => {
      const n = el.name;
      if (!n || n.endsWith('[]')) return;
      if (el.type === 'radio' && !el.checked) return;
      if (el.type === 'checkbox' && !el.checked) return;
      o[n] = (el.value ?? '').trim();
    });
    return o;
  }

  // Build intake payload from DS-160 form
  function buildIntakePayload() {
    const raw = collectAllNamed();
    const companions = [];
    document.querySelectorAll('.ds160-companion-row').forEach((row) => {
      const n = row.querySelector('[name="companionName[]"]')?.value?.trim();
      const r = row.querySelector('[name="companionRelationship[]"]')?.value?.trim();
      const a = row.querySelector('[name="companionAge[]"]')?.value?.trim();
      if (n || r) companions.push({ name: n, relationship: r, age: a });
    });
    const socialMedia = [];
    document.querySelectorAll('[name="socialPlatform[]"]').forEach((sel, i) => {
      const platform = sel?.value?.trim();
      const handle = document.querySelectorAll('[name="socialHandle[]"]')[i]?.value?.trim();
      if (platform || handle) socialMedia.push({ platform, handle });
    });
    const docSections = {};
    document.querySelectorAll('.ds160-doc-section').forEach((section) => {
      const sectionId = section.dataset.docSection;
      const items = [];
      section.querySelectorAll('.ds160-doc-row').forEach((row) => {
        const type = row.querySelector('.ds160-doc-type-select')?.value;
        const input = row.querySelector('.ds160-doc-input');
        const hasFiles = input?.files?.length > 0;
        if (type || hasFiles) items.push({ type, fileCount: hasFiles ? input.files.length : 0 });
      });
      if (items.length) docSections[sectionId] = items;
    });
    return {
      identity: {
        raw,
        socialMedia, languages: getFormVals('language[]'), countriesVisited: getFormVals('country[]'),
      },
      travel: {
        location: getFormVal('locationSelect'), visaType: getFormVal('visaTypeSelect'),
        purpose: getFormVal('travelPurposeSelect'), travelPlans: getFormVal('travelPlans'),
        companions,
      },
      financial: {
        primaryOccupation: getFormVal('primaryOccupation'), employerName: getFormVal('employerName'),
        sevisId: getFormVal('sevisId'), usSchoolName: getFormVal('usSchoolName'),
        usEmployerName: getFormVal('usEmployerName'),
      },
      home_ties: {
        fatherInUS: getFormVal('fatherInUS'), motherInUS: getFormVal('motherInUS'),
        immediateRelatives: getFormVal('immediateRelatives'), otherRelatives: getFormVal('otherRelatives'),
      },
      documents: docSections,
    };
  }

  // Sign and Submit: POST to backend or navigate to confirmation
  document.getElementById('ds160SignSubmit')?.addEventListener('click', async () => {
    const applicantToken = sessionStorage.getItem('visaintel_access_link_token');
    const willSubmitToApi = Boolean(apiBase && applicantToken);
    if (apiBase && !applicantToken) {
      window.location.href = '/access-cust/';
      return;
    }
    const signCaptchaVal = document.getElementById('signCaptcha')?.value?.trim();
    const expectedSignCaptcha = document.getElementById('signCaptchaImg')?.textContent?.trim();
    if (expectedSignCaptcha && (!signCaptchaVal || signCaptchaVal.toUpperCase() !== expectedSignCaptcha.toUpperCase())) {
      initSignCaptcha();
      return;
    }
    const btn = document.getElementById('ds160SignSubmit');
    if (btn) { btn.disabled = true; btn.textContent = 'Submitting…'; }
    if (willSubmitToApi) {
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
          localStorage.removeItem('visaintel_access_link_token');
          localStorage.removeItem('visaintel_access_link_expires');
          goToStep(24);
          if (data.caseId) {
            const displayId = toDisplayAppId(data.caseId) || data.caseId;
            const confirmEl = document.getElementById('confirmAppId');
            if (confirmEl) confirmEl.textContent = displayId;
          }
        } else {
          throw new Error(data.message || data.error || 'Submission failed');
        }
      } catch (_) {}
      finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Sign and Submit Application'; }
      }
    } else {
      goToStep(24);
      if (btn) { btn.disabled = false; btn.textContent = 'Sign and Submit Application'; }
    }
  });

  // Review page: Edit links — only allow navigation to filled/saved steps
  document.querySelectorAll('[data-goto]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const step = parseInt(a.dataset.goto, 10);
      if (!step) return;
      const maxAllowed = getMaxAllowedStep();
      if (step > maxAllowed) return;
      goToStep(step);
    });
  });

  // Document upload: add/remove rows with doc type + file input per section
  document.querySelectorAll('.ds160-doc-section').forEach((section) => {
    const list = section.querySelector('.ds160-doc-list');
    const addBtn = section.querySelector('.ds160-doc-add-btn');
    if (!list || !addBtn) return;

    const typesJson = section.dataset.docTypes || '[]';
    let types;
    try { types = JSON.parse(typesJson); } catch { types = ['Other']; }

    function createDocRow() {
      const row = document.createElement('div');
      row.className = 'ds160-doc-row';
      const options = types.map((t) => `<option value="${String(t).replace(/"/g, '&quot;')}">${t}</option>`).join('');
      row.innerHTML = `
        <div class="ds160-doc-row-inner">
          <select class="ds160-doc-type-select" name="docType[]">${options}</select>
          <input type="file" class="ds160-doc-input" accept="image/*,.pdf" multiple name="docFile[]">
          <button type="button" class="ds160-doc-remove-btn" title="Remove document"><span class="ds160-doc-remove-icon">✕</span></button>
        </div>
        <div class="ds160-doc-file-names"></div>
      `;
      const fileInput = row.querySelector('.ds160-doc-input');
      const fileNames = row.querySelector('.ds160-doc-file-names');
      fileInput.addEventListener('change', async function () {
        const names = Array.from(this.files || []).map((f) => f.name).join(', ');
        fileNames.textContent = names ? `Selected: ${names}` : '';
        fileNames.className = 'ds160-doc-file-names' + (names ? ' has-files' : '');
        const token = sessionStorage.getItem('visaintel_access_link_token');
        const docType = row.querySelector('.ds160-doc-type-select')?.value;
        if (apiBase && token && docType && this.files?.length) {
          for (const file of Array.from(this.files)) {
            try {
              const buf = await file.arrayBuffer();
              const b64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
              await fetch(`${apiBase}/api/intake/documents/upload`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, documentType: docType, fileName: file.name, content: b64, mimeType: file.type || null }),
              });
            } catch (_) {}
          }
        }
      });
      row.querySelector('.ds160-doc-remove-btn').addEventListener('click', () => row.remove());
      return row;
    }

    addBtn.addEventListener('click', () => list.appendChild(createDocRow()));
  });

  // Derive unique 9-char display ID from case ID (UUID) — one per applicant
  function toDisplayAppId(caseId) {
    if (!caseId || typeof caseId !== 'string') return null;
    const hex = caseId.replace(/-/g, '').slice(0, 9);
    return hex.toUpperCase();
  }

  // Generate client-side unique ID when no backend (demo mode)
  function generateClientAppId() {
    const t = Date.now().toString(36).toUpperCase();
    const r = Math.random().toString(36).slice(2, 5).toUpperCase();
    return (t.slice(-5) + r).slice(-9);
  }

  function updateAllAppIds(displayId) {
    const els = ['appId', 'appIdBox', 'appIdFormHeader', 'confirmAppId'];
    els.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = displayId;
    });
  }

  // Restore country/visa and draft from API when token active (retains across sessions)
  async function restoreSessionFromToken() {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token') || (window.location.hash ? new URLSearchParams(window.location.hash.slice(1)).get('token') : null);
    let token = urlToken || sessionStorage.getItem('visaintel_access_link_token');
    // Fallback to localStorage for persistence across tab close (token + country + visa)
    if (!token) {
      const storedToken = localStorage.getItem('visaintel_access_link_token');
      const storedExpires = localStorage.getItem('visaintel_access_link_expires');
      if (storedToken && storedExpires && new Date(storedExpires) > new Date()) {
        token = storedToken;
        sessionStorage.setItem('visaintel_access_link_token', token);
        sessionStorage.setItem('visaintel_access_link_expires', storedExpires);
        const country = localStorage.getItem('visaintel_destination_country');
        const visaType = localStorage.getItem('visaintel_visa_type');
        if (country) sessionStorage.setItem('visaintel_destination_country', country);
        if (visaType) sessionStorage.setItem('visaintel_visa_type', visaType);
        // Restore URL params so they persist on refresh
        const url = new URL(window.location.href);
        if (!url.searchParams.has('token')) url.searchParams.set('token', token);
        if (country && !url.searchParams.has('country')) url.searchParams.set('country', country);
        if (visaType && !url.searchParams.has('visaType')) url.searchParams.set('visaType', visaType);
        window.history.replaceState({}, '', url.toString());
      }
    }
    if (!token) return;
    try {
      const res = await fetch(`${apiBase}/api/auth/applicant/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.valid) {
        if (urlToken) {
          sessionStorage.setItem('visaintel_access_link_token', token);
          sessionStorage.setItem('visaintel_access_link_expires', data.expiresAt || '');
          if (data.expiresAt) {
            localStorage.setItem('visaintel_access_link_token', token);
            localStorage.setItem('visaintel_access_link_expires', data.expiresAt);
          }
        }
        if (data.country) {
          sessionStorage.setItem('visaintel_destination_country', data.country);
          localStorage.setItem('visaintel_destination_country', data.country);
        }
        if (data.visaType) {
          sessionStorage.setItem('visaintel_visa_type', data.visaType);
          localStorage.setItem('visaintel_visa_type', data.visaType);
        }
        // Also persist country/visa from URL params (e.g. from access-cust redirect)
        const urlCountry = params.get('country');
        const urlVisa = params.get('visaType');
        if (urlCountry) {
          sessionStorage.setItem('visaintel_destination_country', urlCountry);
          localStorage.setItem('visaintel_destination_country', urlCountry);
        }
        if (urlVisa) {
          sessionStorage.setItem('visaintel_visa_type', urlVisa);
          localStorage.setItem('visaintel_visa_type', urlVisa);
        }
        if (data.caseId) {
          const displayId = toDisplayAppId(data.caseId);
          if (displayId) {
            sessionStorage.setItem('visaintel_app_id', displayId);
            sessionStorage.setItem('visaintel_case_id', data.caseId);
            updateAllAppIds(displayId);
          }
        }
        window.__visaintel_pending_draft_token = token;
      }
    } catch (_) {}
  }

  function populateFormFromDraft(draft) {
    if (!draft || typeof draft !== 'object') return;
    const raw = draft.identity?.raw || {};
    const skipForSecurity = ['securityAnswer', 'securityAnswerConfirm'];
    Object.entries(raw).forEach(([name, val]) => {
      if (skipForSecurity.includes(name)) return;
      const el = document.querySelector(`[name="${name}"]`);
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) {
        if (el.type === 'radio' || el.type === 'checkbox') {
          const opt = document.querySelector(`[name="${name}"][value="${String(val)}"]`);
          if (opt) opt.checked = true;
        } else {
          el.value = String(val ?? '');
        }
      }
    });
    if (raw.securityAnswer) {
      expectedSecurityAnswer = String(raw.securityAnswer).trim();
      const confirmGroup = document.getElementById('securityAnswerConfirmGroup');
      const answerInput = document.getElementById('securityAnswer');
      if (confirmGroup) confirmGroup.style.display = 'none';
      if (answerInput) answerInput.placeholder = 'Enter the answer you set in your first session';
    }
    if (raw.securityQuestion) {
      expectedSecurityQuestion = String(raw.securityQuestion).trim();
      sessionStorage.setItem('visaintel_security_question', expectedSecurityQuestion);
      const questionSelect = document.getElementById('securityQuestion');
      if (questionSelect) {
        questionSelect.value = expectedSecurityQuestion;
        questionSelect.disabled = true;
        questionSelect.setAttribute('aria-readonly', 'true');
      }
    }
    if (draft.travel?.location) {
      const loc = document.getElementById('locationSelect');
      if (loc && draft.travel.location) loc.value = draft.travel.location;
    }
    if (draft.travel?.visaType) {
      const visa = document.getElementById('visaTypeSelect');
      if (visa && draft.travel.visaType) visa.value = draft.travel.visaType;
    }
    populateCountrySelects();
    if (typeof updateConditionalFields === 'function') updateConditionalFields();
    setLastSavedStep(24); // Restored draft: allow navigation to all steps
  }

  async function loadDraftFromApi(token) {
    if (!apiBase || !token) return;
    try {
      const res = await fetch(`${apiBase}/api/intake/draft?token=${encodeURIComponent(token)}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.draft) populateFormFromDraft(data.draft);
    } catch (_) {}
  }

  function showSavedSuccessNotification() {
    let toast = document.getElementById('ds160SavedToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'ds160SavedToast';
      document.body.appendChild(toast);
    }
    toast.textContent = 'Saved successfully';
    toast.style.opacity = '1';
    setTimeout(() => { toast.style.opacity = '0'; }, 2500);
  }

  // Save draft: API when token exists, localStorage for demo users
  async function saveDraft() {
    const token = sessionStorage.getItem('visaintel_access_link_token');
    const payload = buildIntakePayload();
    const saveBtn = document.querySelector('.ds160-btn-save');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; }
    let saved = false;
    try {
      if (token && apiBase) {
        const res = await fetch(`${apiBase}/api/intake/draft`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, token }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          setLastSavedStep(currentStep);
          updateNavButtonStates();
          saved = true;
        }
      } else {
        try {
          localStorage.setItem(DEMO_DRAFT_KEY, JSON.stringify({ draft: payload, step: currentStep, savedAt: new Date().toISOString() }));
          setLastSavedStep(currentStep);
          updateNavButtonStates();
          saved = true;
        } catch (_) {}
      }
      if (saveBtn) { saveBtn.textContent = 'Save'; saveBtn.disabled = false; }
      if (saved) showSavedSuccessNotification();
    } catch (_) {
      if (saveBtn) { saveBtn.textContent = 'Save'; saveBtn.disabled = false; }
    }
  }

  function restoreDemoDraft() {
    try {
      const stored = localStorage.getItem(DEMO_DRAFT_KEY);
      if (!stored) return false;
      const { draft, step } = JSON.parse(stored);
      if (!draft || !step) return false;
      populateFormFromDraft(draft);
      setLastSavedStep(step);
      return true;
    } catch (_) {
      return false;
    }
  }

  // Generate random 6-char captcha (avoid ambiguous chars: 0/O, 1/I/l)
  function generateCaptcha() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  function initCaptcha() {
    const el = document.getElementById('captchaImg');
    if (el) el.textContent = generateCaptcha();
    document.getElementById('captchaInput')?.focus();
  }

  function initSignCaptcha() {
    const el = document.getElementById('signCaptchaImg');
    if (el) el.textContent = generateCaptcha();
    document.getElementById('signCaptcha')?.focus();
  }

  function refreshCaptcha(displayElId, inputElId) {
    const displayEl = document.getElementById(displayElId);
    const inputEl = document.getElementById(inputElId);
    if (displayEl) displayEl.textContent = generateCaptcha();
    if (inputEl) { inputEl.value = ''; inputEl.focus(); }
  }

  (async function init() {
    await restoreSessionFromToken();
    const storedId = sessionStorage.getItem('visaintel_app_id');
    if (storedId) {
      updateAllAppIds(storedId);
    } else {
      const displayId = generateClientAppId();
      sessionStorage.setItem('visaintel_app_id', displayId);
      updateAllAppIds(displayId);
    }
    applyCountryTheme();
    initLocationAndVisaSelects();
    initCaptcha();
    populateCountrySelects();
    document.getElementById('captchaRefresh')?.addEventListener('click', () => refreshCaptcha('captchaImg', 'captchaInput'));
    document.getElementById('securityAnswer')?.addEventListener('input', () => {
      const confirmEl = document.getElementById('securityAnswerConfirm');
      if (confirmEl) confirmEl.value = '';
      document.getElementById('ds160SecurityError')?.style.setProperty('display', 'none');
    });
    document.getElementById('securityAnswerConfirm')?.addEventListener('input', () => {
      document.getElementById('ds160SecurityError')?.style.setProperty('display', 'none');
    });
    document.getElementById('signCaptchaRefresh')?.addEventListener('click', () => refreshCaptcha('signCaptchaImg', 'signCaptcha'));
    const pendingToken = window.__visaintel_pending_draft_token;
    let restoredStep = 1;
    if (pendingToken) {
      delete window.__visaintel_pending_draft_token;
      await loadDraftFromApi(pendingToken);
    } else if (!sessionStorage.getItem('visaintel_access_link_token')) {
      const demo = JSON.parse(localStorage.getItem(DEMO_DRAFT_KEY) || '{}');
      if (demo.draft && demo.step) {
        restoredStep = Math.min(Math.max(1, demo.step), 24);
        restoreDemoDraft();
      }
    }
    goToStep(restoredStep);
    document.querySelectorAll('.ds160-btn-save').forEach((btn) => {
      btn.addEventListener('click', saveDraft);
    });
    document.querySelectorAll('.ds160-step .ds160-bottom-nav').forEach((nav) => {
      if (!nav.querySelector('.ds160-step-validation-error')) {
        const err = document.createElement('p');
        err.className = 'ds160-step-validation-error ds160-validation-error';
        nav.insertBefore(err, nav.firstChild);
      }
    });
  })();
})();
