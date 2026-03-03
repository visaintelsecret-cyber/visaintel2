/**
 * Centralized destination (country + visa type) config.
 * Master Jurisdiction Structure — Tier, Core Visa Types, Application System.
 * Used by access-control, assessment-cust, consulate headers.
 * Add header banner refs per country when shared.
 */
(function () {
  const DESTINATIONS = [
    // Tier 1 — agency/sub for consulate header (banner refs added when shared)
    { code: 'UK', name: 'United Kingdom', tier: 1, system: 'UKVI Online', agency: 'UK VISAS AND IMMIGRATION', sub: 'CONSULAR ELECTRONIC APPLICATION CENTER', visaTypes: [
      { value: 'UK-Visitor', label: 'Visitor' },
      { value: 'UK-SkilledWorker', label: 'Skilled Worker' },
      { value: 'UK-Student', label: 'Student' },
      { value: 'UK-Family', label: 'Family' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'US', name: 'United States', tier: 1, system: 'DS-160 / USCIS', agency: 'U.S. DEPARTMENT of STATE', sub: 'CONSULAR ELECTRONIC APPLICATION CENTER', visaTypes: [
      { value: 'B1', label: 'Business (B1)' },
      { value: 'B2', label: 'Tourism (B2)' },
      { value: 'B1-Conference', label: 'Conference (B1)' },
      { value: 'B1-Sports', label: 'Sports / Athletes (B1 or P)' },
      { value: 'F1', label: 'Student (F-1 / M-1)' },
      { value: 'H1B', label: 'Worker H-1B' },
      { value: 'L1', label: 'Worker L-1' },
      { value: 'O1', label: 'Worker O-1' },
      { value: 'Immigrant', label: 'Immigrant' },
      { value: 'Medical', label: 'Medical Treatment' },
      { value: 'Family', label: 'Family Visit' },
      { value: 'Transit', label: 'Transit' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'CA', name: 'Canada', tier: 1, system: 'IRCC Portal', agency: 'GOVERNMENT OF CANADA', sub: 'IMMIGRATION, REFUGEES AND CITIZENSHIP CANADA', visaTypes: [
      { value: 'CA-Visitor', label: 'Visitor' },
      { value: 'CA-Study', label: 'Study' },
      { value: 'CA-Work', label: 'Work' },
      { value: 'CA-PR', label: 'Permanent Resident' },
      { value: 'CA-Transit', label: 'Transit' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'AU', name: 'Australia', tier: 1, system: 'ImmiAccount', agency: 'DEPARTMENT OF HOME AFFAIRS', sub: 'AUSTRALIAN GOVERNMENT', visaTypes: [
      { value: 'AU-600', label: 'Visitor 600' },
      { value: 'AU-500', label: 'Student 500' },
      { value: 'AU-189', label: 'Skilled 189' },
      { value: 'AU-190', label: 'Skilled 190' },
      { value: 'AU-Business', label: 'Business Visitor' },
      { value: 'Transit', label: 'Transit' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'DE', name: 'Germany', tier: 1, system: 'VIDEX', visaTypes: [
      { value: 'DE-Schengen', label: 'Schengen' },
      { value: 'DE-NationalD', label: 'National D' },
      { value: 'DE-BlueCard', label: 'EU Blue Card' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'FR', name: 'France', tier: 1, system: 'France-Visas', visaTypes: [
      { value: 'FR-Schengen', label: 'Schengen' },
      { value: 'FR-LongStay', label: 'Long Stay' },
      { value: 'FR-TalentPassport', label: 'Talent Passport' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'NL', name: 'Netherlands', tier: 1, system: 'IND Portal', visaTypes: [
      { value: 'NL-ShortStay', label: 'Short Stay' },
      { value: 'NL-MVV', label: 'MVV' },
      { value: 'NL-SkilledMigrant', label: 'Skilled Migrant' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'IE', name: 'Ireland', tier: 1, system: 'AVATS', visaTypes: [
      { value: 'IE-C', label: 'C Visa' },
      { value: 'IE-D', label: 'D Visa' },
      { value: 'IE-CriticalSkills', label: 'Critical Skills' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'SE', name: 'Sweden', tier: 1, system: 'Migrationverket', visaTypes: [
      { value: 'SE-Visitor', label: 'Visitor' },
      { value: 'SE-Work', label: 'Work' },
      { value: 'SE-Study', label: 'Study' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'NZ', name: 'New Zealand', tier: 1, system: 'Immigration NZ', visaTypes: [
      { value: 'NZ-Visitor', label: 'Visitor' },
      { value: 'NZ-Skilled', label: 'Skilled' },
      { value: 'NZ-Student', label: 'Student' },
      { value: 'Other', label: 'Other' },
    ]},
    // Tier 2
    { code: 'IT', name: 'Italy', tier: 2, system: 'Consular + Paper', visaTypes: [
      { value: 'IT-Schengen', label: 'Schengen' },
      { value: 'IT-Work', label: 'Work' },
      { value: 'IT-Study', label: 'Study' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'ES', name: 'Spain', tier: 2, system: 'Online + Embassy', visaTypes: [
      { value: 'ES-Tourist', label: 'Tourist' },
      { value: 'ES-Work', label: 'Work' },
      { value: 'ES-DigitalNomad', label: 'Digital Nomad' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'PT', name: 'Portugal', tier: 2, system: 'SEF', visaTypes: [
      { value: 'PT-Tourist', label: 'Tourist' },
      { value: 'PT-D7', label: 'D7' },
      { value: 'PT-DigitalNomad', label: 'Digital Nomad' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'CH', name: 'Switzerland', tier: 2, system: 'Cantonal', visaTypes: [
      { value: 'CH-Schengen', label: 'Schengen' },
      { value: 'CH-Residence', label: 'Residence' },
      { value: 'CH-Work', label: 'Work' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'AT', name: 'Austria', tier: 2, system: 'Embassy', visaTypes: [
      { value: 'AT-Schengen', label: 'Schengen' },
      { value: 'AT-RedWhiteRed', label: 'Red-White-Red Card' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'BE', name: 'Belgium', tier: 2, system: 'Embassy', visaTypes: [
      { value: 'BE-Schengen', label: 'Schengen' },
      { value: 'BE-LongStay', label: 'Long Stay' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'DK', name: 'Denmark', tier: 2, system: 'SIRI', visaTypes: [
      { value: 'DK-Visitor', label: 'Visitor' },
      { value: 'DK-PositiveList', label: 'Positive List Work' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'FI', name: 'Finland', tier: 2, system: 'Enter Finland', visaTypes: [
      { value: 'FI-Schengen', label: 'Schengen' },
      { value: 'FI-Work', label: 'Work' },
      { value: 'FI-Startup', label: 'Startup' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'PL', name: 'Poland', tier: 2, system: 'e-Konsulat', visaTypes: [
      { value: 'PL-Schengen', label: 'Schengen' },
      { value: 'PL-NationalD', label: 'National D' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'CZ', name: 'Czech Republic', tier: 2, system: 'Embassy', visaTypes: [
      { value: 'CZ-Schengen', label: 'Schengen' },
      { value: 'CZ-EmployeeCard', label: 'Employee Card' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'UAE', name: 'United Arab Emirates', tier: 2, system: 'ICP / GDRFA', visaTypes: [
      { value: 'UAE-Tourist', label: 'Tourist' },
      { value: 'UAE-Employment', label: 'Employment' },
      { value: 'UAE-GoldenVisa', label: 'Golden Visa' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'QA', name: 'Qatar', tier: 2, system: 'MOI Portal', visaTypes: [
      { value: 'QA-Visit', label: 'Visit' },
      { value: 'QA-Work', label: 'Work' },
      { value: 'QA-Residency', label: 'Residency' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'SA', name: 'Saudi Arabia', tier: 2, system: 'Enjaz / Absher', visaTypes: [
      { value: 'SA-Visit', label: 'Visit' },
      { value: 'SA-Work', label: 'Work' },
      { value: 'SA-PremiumResidency', label: 'Premium Residency' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'KR', name: 'South Korea', tier: 2, system: 'Korea Visa Portal', visaTypes: [
      { value: 'KR-Visitor', label: 'Visitor' },
      { value: 'KR-Student', label: 'Student' },
      { value: 'KR-Work', label: 'Work' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'JP', name: 'Japan', tier: 2, system: 'COE + Embassy', visaTypes: [
      { value: 'JP-Visitor', label: 'Visitor' },
      { value: 'JP-Engineer', label: 'Engineer' },
      { value: 'JP-Student', label: 'Student' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'SG', name: 'Singapore', tier: 2, system: 'MOM Online', visaTypes: [
      { value: 'SG-Visit', label: 'Visit' },
      { value: 'SG-EmploymentPass', label: 'Employment Pass' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'MY', name: 'Malaysia', tier: 2, system: 'eVISA', visaTypes: [
      { value: 'MY-Tourist', label: 'Tourist' },
      { value: 'MY-Employment', label: 'Employment' },
      { value: 'MY-MM2H', label: 'MM2H' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'ZA', name: 'South Africa', tier: 2, system: 'VFS + DHA', visaTypes: [
      { value: 'ZA-Visitor', label: 'Visitor' },
      { value: 'ZA-CriticalSkills', label: 'Critical Skills' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'TR', name: 'Turkey', tier: 2, system: 'eVisa Portal', visaTypes: [
      { value: 'TR-eVisa', label: 'eVisa' },
      { value: 'TR-Work', label: 'Work' },
      { value: 'TR-Residence', label: 'Residence' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'CN', name: 'China', tier: 2, system: 'COVA', visaTypes: [
      { value: 'CN-L', label: 'L Tourist' },
      { value: 'CN-Z', label: 'Z Work' },
      { value: 'CN-X', label: 'X Student' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'IN', name: 'India', tier: 2, system: 'eVisa Portal', visaTypes: [
      { value: 'IN-eTourist', label: 'e-Tourist' },
      { value: 'IN-Business', label: 'Business' },
      { value: 'IN-Medical', label: 'Medical' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'KE', name: 'Kenya', tier: 2, system: 'eCitizen Portal', visaTypes: [
      { value: 'KE-eTA', label: 'eTA' },
      { value: 'KE-Work', label: 'Work' },
      { value: 'KE-Study', label: 'Study' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'RW', name: 'Rwanda', tier: 2, system: 'Irembo', visaTypes: [
      { value: 'RW-VoA', label: 'Visa on Arrival' },
      { value: 'RW-EastAfrica', label: 'East Africa Visa' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'EG', name: 'Egypt', tier: 2, system: 'eVisa / Embassy', visaTypes: [
      { value: 'EG-Tourist', label: 'Tourist' },
      { value: 'EG-Business', label: 'Business' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'MA', name: 'Morocco', tier: 2, system: 'Embassy / eVisa', visaTypes: [
      { value: 'MA-Tourist', label: 'Tourist' },
      { value: 'MA-Business', label: 'Business' },
      { value: 'Other', label: 'Other' },
    ]},
    // Tier 3 (Regional)
    { code: 'GH', name: 'Ghana', tier: 3, system: 'Visa-Free (ECOWAS)', visaTypes: [
      { value: 'GH-ECOWAS', label: 'ECOWAS Free Movement' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'BJ', name: 'Benin', tier: 3, system: 'Visa-Free', visaTypes: [
      { value: 'BJ-ECOWAS', label: 'ECOWAS Free Movement' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'TG', name: 'Togo', tier: 3, system: 'Visa-Free / Border Entry', visaTypes: [
      { value: 'TG-ECOWAS', label: 'ECOWAS Free Movement' },
      { value: 'Other', label: 'Other' },
    ]},
    // Fallback
    { code: 'Schengen', name: 'Schengen (EU)', tier: 2, system: 'Consular', visaTypes: [
      { value: 'Schengen', label: 'Schengen Short Stay' },
      { value: 'Transit', label: 'Transit' },
      { value: 'Other', label: 'Other' },
    ]},
    { code: 'Other', name: 'Other', tier: 0, system: '', visaTypes: [
      { value: 'Medical', label: 'Medical Treatment' },
      { value: 'Family', label: 'Family Visit' },
      { value: 'Transit', label: 'Transit' },
      { value: 'Other', label: 'Other' },
    ]},
  ];

  // ISO codes for flag CDN (flagcdn.com). UK uses 'gb'.
  const FLAG_ISO = { UK: 'gb', US: 'us', CA: 'ca', AU: 'au', DE: 'de', FR: 'fr', NL: 'nl', IE: 'ie', SE: 'se', NZ: 'nz', IT: 'it', ES: 'es', PT: 'pt', CH: 'ch', AT: 'at', BE: 'be', DK: 'dk', FI: 'fi', PL: 'pl', CZ: 'cz', UAE: 'ae', QA: 'qa', SA: 'sa', KR: 'kr', JP: 'jp', SG: 'sg', MY: 'my', ZA: 'za', TR: 'tr', CN: 'cn', IN: 'in', KE: 'ke', RW: 'rw', EG: 'eg', MA: 'ma', GH: 'gh', BJ: 'bj', TG: 'tg', Schengen: 'eu', Other: 'un' };

  // Per-country: banner color, flag, logo. logoUrl optional when immigration logo provided.
  const BANNER_STYLES = {
    UK: { bannerColor: '#012169', bannerColorDark: '#001a52', flagEmoji: '🇬🇧', logoText: 'UK' },
    US: { bannerColor: '#1e3a5f', bannerColorDark: '#152a45', flagEmoji: '🇺🇸', logoText: 'US' },
    CA: { bannerColor: '#CC0000', bannerColorDark: '#990000', flagEmoji: '🇨🇦', logoText: 'CA' },
    AU: { bannerColor: '#012169', bannerColorDark: '#001a52', flagEmoji: '🇦🇺', logoText: 'AU' },
    DE: { bannerColor: '#000000', bannerColorDark: '#1a1a1a', flagEmoji: '🇩🇪', logoText: 'DE' },
    FR: { bannerColor: '#0055A4', bannerColorDark: '#003d7a', flagEmoji: '🇫🇷', logoText: 'FR' },
    NL: { bannerColor: '#AE1C28', bannerColorDark: '#8b1620', flagEmoji: '🇳🇱', logoText: 'NL' },
    IE: { bannerColor: '#169B62', bannerColorDark: '#0f7a4a', flagEmoji: '🇮🇪', logoText: 'IE' },
    SE: { bannerColor: '#006AA7', bannerColorDark: '#005585', flagEmoji: '🇸🇪', logoText: 'SE' },
    NZ: { bannerColor: '#00247D', bannerColorDark: '#001a5c', flagEmoji: '🇳🇿', logoText: 'NZ' },
    IT: { bannerColor: '#009246', bannerColorDark: '#007038', flagEmoji: '🇮🇹', logoText: 'IT' },
    ES: { bannerColor: '#AA151B', bannerColorDark: '#8a1116', flagEmoji: '🇪🇸', logoText: 'ES' },
    PT: { bannerColor: '#006600', bannerColorDark: '#004d00', flagEmoji: '🇵🇹', logoText: 'PT' },
    CH: { bannerColor: '#FF0000', bannerColorDark: '#cc0000', flagEmoji: '🇨🇭', logoText: 'CH' },
    AT: { bannerColor: '#ED2939', bannerColorDark: '#c92230', flagEmoji: '🇦🇹', logoText: 'AT' },
    BE: { bannerColor: '#FDDA24', bannerColorDark: '#c9ae1c', flagEmoji: '🇧🇪', logoText: 'BE' },
    DK: { bannerColor: '#C8102E', bannerColorDark: '#a00d25', flagEmoji: '🇩🇰', logoText: 'DK' },
    FI: { bannerColor: '#003580', bannerColorDark: '#002a66', flagEmoji: '🇫🇮', logoText: 'FI' },
    PL: { bannerColor: '#DC143C', bannerColorDark: '#b01030', flagEmoji: '🇵🇱', logoText: 'PL' },
    CZ: { bannerColor: '#11457E', bannerColorDark: '#0d3564', flagEmoji: '🇨🇿', logoText: 'CZ' },
    UAE: { bannerColor: '#00732F', bannerColorDark: '#005a25', flagEmoji: '🇦🇪', logoText: 'AE' },
    QA: { bannerColor: '#8D1B3D', bannerColorDark: '#6e1630', flagEmoji: '🇶🇦', logoText: 'QA' },
    SA: { bannerColor: '#006C35', bannerColorDark: '#00552a', flagEmoji: '🇸🇦', logoText: 'SA' },
    KR: { bannerColor: '#003478', bannerColorDark: '#002a60', flagEmoji: '🇰🇷', logoText: 'KR' },
    JP: { bannerColor: '#BC002D', bannerColorDark: '#960024', flagEmoji: '🇯🇵', logoText: 'JP' },
    SG: { bannerColor: '#ED2939', bannerColorDark: '#c92230', flagEmoji: '🇸🇬', logoText: 'SG' },
    MY: { bannerColor: '#010066', bannerColorDark: '#01004d', flagEmoji: '🇲🇾', logoText: 'MY' },
    ZA: { bannerColor: '#007749', bannerColorDark: '#005f3a', flagEmoji: '🇿🇦', logoText: 'ZA' },
    TR: { bannerColor: '#E30A17', bannerColorDark: '#b60812', flagEmoji: '🇹🇷', logoText: 'TR' },
    CN: { bannerColor: '#DE2910', bannerColorDark: '#b2210d', flagEmoji: '🇨🇳', logoText: 'CN' },
    IN: { bannerColor: '#FF9933', bannerColorDark: '#cc7a29', flagEmoji: '🇮🇳', logoText: 'IN' },
    KE: { bannerColor: '#006600', bannerColorDark: '#004d00', flagEmoji: '🇰🇪', logoText: 'KE' },
    RW: { bannerColor: '#20603B', bannerColorDark: '#194d2f', flagEmoji: '🇷🇼', logoText: 'RW' },
    EG: { bannerColor: '#C8102E', bannerColorDark: '#a00d25', flagEmoji: '🇪🇬', logoText: 'EG' },
    MA: { bannerColor: '#C1272D', bannerColorDark: '#9a1f24', flagEmoji: '🇲🇦', logoText: 'MA' },
    GH: { bannerColor: '#006B3F', bannerColorDark: '#005532', flagEmoji: '🇬🇭', logoText: 'GH' },
    BJ: { bannerColor: '#008751', bannerColorDark: '#006b41', flagEmoji: '🇧🇯', logoText: 'BJ' },
    TG: { bannerColor: '#006233', bannerColorDark: '#004e28', flagEmoji: '🇹🇬', logoText: 'TG' },
    Schengen: { bannerColor: '#003399', bannerColorDark: '#002a73', flagEmoji: '🇪🇺', logoText: 'EU' },
    Other: { bannerColor: '#1e3a5f', bannerColorDark: '#152a45', flagEmoji: '🌍', logoText: '' },
  };

  function getBannerStyle(code) {
    const style = BANNER_STYLES[code] || BANNER_STYLES.Other;
    const iso = FLAG_ISO[code] || code.toLowerCase();
    return { ...style, flagUrl: `https://flagcdn.com/w160/${iso}.png`, flagUrlSmall: `https://flagcdn.com/w80/${iso}.png` };
  }

  function getCountries() {
    return DESTINATIONS.map((d) => ({ code: d.code, name: d.name, tier: d.tier, system: d.system }));
  }

  function getVisaTypesForCountry(countryCode) {
    const dest = DESTINATIONS.find((d) => d.code === countryCode);
    return dest ? dest.visaTypes : [];
  }

  function getCountryByCode(code) {
    return DESTINATIONS.find((d) => d.code === code) || null;
  }

  function getCountryNameForDisplay(code) {
    const c = getCountryByCode(code);
    return c ? c.name : code;
  }

  function getApplicationSystem(code) {
    const c = getCountryByCode(code);
    return c ? c.system : '';
  }

  // Neutral landing content — works for any embassy, no country-specific references
  const LANDING_DEFAULT = {
    pageTitle: 'Visa Assessment',
    pageSubtitle: 'Apply For a Visa',
    welcomeIntro: 'On this website, you can complete your visa assessment. Filling out the application on our site is the first step in the process. After you submit your application, you can move on to the next steps, such as signing up for an interview or appointment.',
    beforeYouStartTitle: 'Important: Before You Start',
    beforeYouStartItems: ['Learn about Types of Visas', 'List of Documents and Information you will need', 'Browser Requirements', 'How to complete the application'],
    applicationDisclaimer: 'Other people can assist you with your visa application. However, you must electronically sign and submit your own application.',
    performanceNote: '**Please be patient as you use this form. Download times may vary depending on your internet connection speed.**',
    getStartedInstructions: 'Select a location and make sure you have the documents and information you will need.',
    additionalInfoLinks: [
      { text: 'Read more about visa requirements for your chosen destination.', href: '#' },
      { text: 'Visit the website of the Embassy or Consulate where you will apply.', href: '#' },
    ],
  };

  const LANDING_BY_COUNTRY_VISA = {};

  function getLandingContent(countryCode, visaValue) {
    const key = countryCode && visaValue ? `${countryCode}-${visaValue}` : null;
    const specific = key ? LANDING_BY_COUNTRY_VISA[key] : null;
    const countryOnly = countryCode ? LANDING_BY_COUNTRY_VISA[countryCode] : null;
    const merged = { ...LANDING_DEFAULT, ...countryOnly, ...specific };
    // Override title with country + visa when both are set (so visa type shows in form title)
    if (countryCode && visaValue) {
      const c = getCountryByCode(countryCode);
      const types = getVisaTypesForCountry(countryCode);
      const visaLabel = types.find((t) => t.value === visaValue)?.label || visaValue;
      merged.pageTitle = `${c?.name || countryCode} — ${visaLabel} Visa`;
      merged.pageSubtitle = merged.pageSubtitle || `Apply For a ${c?.name || countryCode} ${visaLabel} Visa`;
    }
    return merged;
  }

  function getHeaderConfig(code) {
    const c = getCountryByCode(code);
    const name = c ? c.name.toUpperCase() : '';
    const agency = c?.agency || (name ? `${name} IMMIGRATION` : 'CONSULAR APPLICATION CENTER');
    const sub = c?.sub || (name ? 'ELECTRONIC VISA APPLICATION CENTER' : '');
    return { agency, sub };
  }

  /** Seal text for app-id-box (agency + country name, country-specific) */
  function getSealText(code) {
    const c = getCountryByCode(code);
    if (!c) return 'CONSULAR APPLICATION CENTER<br>VISA ASSESSMENT';
    const agency = (c.agency || `${c.name.toUpperCase()} IMMIGRATION`).toUpperCase();
    const country = c.name.toUpperCase();
    return `${agency}<br>${country}`;
  }

  function codeToFormValue(code) {
    const c = getCountryByCode(code);
    return c ? c.name : code;
  }

  function formValueToCode(formValue) {
    const map = {};
    DESTINATIONS.forEach((d) => { map[d.name] = d.code; });
    return map[formValue] || formValue;
  }

  window.VISAINTEL_DESTINATIONS = {
    list: DESTINATIONS,
    BANNER_STYLES,
    FLAG_ISO,
    getCountries,
    getVisaTypesForCountry,
    getCountryByCode,
    getCountryNameForDisplay,
    getApplicationSystem,
    getHeaderConfig,
    getSealText,
    getBannerStyle,
    getLandingContent,
    codeToFormValue,
    formValueToCode,
  };
})();
