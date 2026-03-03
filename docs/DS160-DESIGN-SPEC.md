# DS-160 Design Specification — 100% Exact Match

Reference: U.S. Department of State Online Nonimmigrant Visa Application (DS-160)

---

## 1. Header Banner

| Element | Specification |
|---------|---------------|
| **Background** | Dark navy blue (`#1e3a5f` or similar), full width |
| **Left** | Circular seal/flag (country-specific) |
| **Center** | Primary: "U.S. DEPARTMENT of STATE" — large white serif/sans-serif |
| | Secondary: "CONSULAR ELECTRONIC APPLICATION CENTER" — smaller white |
| **Right** | "Exit" button (white text, dark red bg) |
| | "Select Tooltip Language" label + dropdown (white/gray bg) |
| **Optional** | Contact Us, Help links (white) |

---

## 2. Application Tabs (below header)

| Tab | Active State | Inactive State |
|-----|--------------|----------------|
| COMPLETE | Reddish-brown bg, white text | Light gray bg, dark gray text |
| REVIEW | — | — |
| SIGN | — | — |

---

## 3. Page Title Bar (light gray bg)

- "Online Nonimmigrant Visa Application (DS-160)" — dark gray
- "Application ID: XXXXX" — dark red, bold (when applicable)

---

## 4. Left Sidebar Navigation

| Element | Specification |
|---------|---------------|
| **Background** | Light blue (`#e8f4fc` or similar) |
| **Completed sections** | Green checkmark + white text |
| **Active section** | Darker blue highlight + white right arrow |
| **Active sub-section** | Dark gray bg, white text |
| **Inactive sections** | White or light text |
| **Help box** | Light gray, "Help: Navigation Buttons" |

**Sections (DS-160 structure):**
- Getting Started
- Personal 1, Personal 2
- Address and Phone
- Passport
- Travel
- Travel Companions
- Previous U.S. Travel
- U.S. Point of Contact
- Family
- Work / Education / Training
- Security and Background (Part 1–5)
- Crew Visa

---

## 5. Main Content Area

| Element | Specification |
|---------|---------------|
| **Background** | White |
| **Page title** | "Online Nonimmigrant Visa Application (DS-160)" — dark red, underlined |
| **Section title** | Large dark blue sans-serif (e.g. "Application Information", "Security and Background: Part 2") |
| **Body text** | Black sans-serif |
| **Important text** | Bold, dark red |
| **Links** | Dark blue, underlined |
| **Question format** | "Q:" in dark blue, "A:" with Yes/No radio buttons |
| **Separators** | Thin gray horizontal lines between questions |

---

## 6. Form Fields

| Type | Specification |
|------|---------------|
| **Dropdown** | White/gray bg, black border, optional globe icon |
| **Text input** | White bg, black border |
| **Radio buttons** | Standard Yes/No, filled circle when selected |
| **ID/Info box** | Thin black border, seal + Application ID in dark red |

---

## 7. Primary Action Buttons

| Button | Style |
|--------|-------|
| START AN APPLICATION | Dark red gradient, white uppercase text, white arrow (→) |
| UPLOAD AN APPLICATION | Same |
| RETRIEVE AN APPLICATION | Same |
| Continue | Light blue gradient, white text |
| Back / Save / Next | Reddish-brown gradient, white text, arrow icons |
| Cancel | Light gray gradient, black text |

---

## 8. Footer

| Element | Specification |
|---------|---------------|
| **Left** | Blue circular seal with white "C" |
| **Text** | "This site is managed by the Bureau of Consular Affairs..." — small black |
| **Links** | Copyright Information, Disclaimers, Paperwork Reduction Act — blue underlined |
| **Right** | Page number "(28)" — small gray |

---

## 9. Landing Page Specifics

- **Welcome** — bold red heading
- **Important: Before You Start** — numbered links (dark blue, underlined)
- **Get Started** — location dropdown (yellow-tinted), CAPTCHA
- **FAQs** button — light blue gradient
- **Tooltip/Translation** box — light gray, red note about translations

---

## 10. Country Adaptation

- Replace U.S. seal with country flag
- Replace "U.S. DEPARTMENT of STATE" with country agency (e.g. "UK VISAS AND IMMIGRATION")
- Use country colors for banner, tabs, primary buttons
- Maintain exact layout, typography, spacing

---

## Implementation Phases

1. **Phase 1:** Header, tabs, footer (shared across all 25 pages) ✅
2. **Phase 2:** Left sidebar navigation structure ✅
3. **Phase 3:** Main content layout, form field styles, button styles ✅
4. **Phase 4:** Page-by-page content (25 pages) — Batch 1 (pages 1-5) ✅

### Batch 1 Completed (Pages 1-5)
- **Page 1:** Landing — Welcome, Get Started, location dropdown, CAPTCHA, START/UPLOAD/RETRIEVE buttons
- **Page 2:** Application Information — Application ID box, Security Question, Continue/Cancel
- **Page 3:** Personal Information 1 — Surnames, Given Names, other names, sex, marital status, DOB, etc.
- **Page 4:** Personal Information 2 — Nationality, IDs (National, SSN, Taxpayer)
- **Page 5:** Address and Phone — Home address, mailing address, phone numbers, email

**URL:** `/ds160-form/` or `http://localhost:3000/ds160-form/`
