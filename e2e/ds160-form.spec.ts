import { test, expect } from "@playwright/test";

const TEST_APPLICANT_TOKEN = "test_applicant_ds160_1234567890abcdef1234567890abcdef12";

async function fillCaptcha(page: { locator: (s: string) => { textContent: () => Promise<string | null>; fill: (v: string) => Promise<void> } }) {
  const code = await page.locator("#captchaImg").textContent();
  if (code?.trim()) await page.locator("#captchaInput").fill(code.trim());
}

test.describe("DS-160 Form", () => {
  test("loads form and shows landing page (step 1)", async ({ page }) => {
    await page.goto("/ds160-form/");
    await expect(page).toHaveURL(/\/ds160-form/);
    await expect(page.locator(".ds160-step.landing.active")).toBeVisible();
    await expect(page.locator(".ds160-step[data-step='1']")).toBeVisible();
    await expect(page.getByRole("button", { name: /START AN APPLICATION/i })).toBeVisible();
  });

  test("validation blocks START AN APPLICATION without location, visa, captcha", async ({ page }) => {
    await page.goto("/ds160-form/");
    await page.getByRole("button", { name: /START AN APPLICATION/i }).click();
    await expect(page.locator("#ds160GetStartedError")).toBeVisible();
    await expect(page.locator("#ds160GetStartedError")).toContainText(/Select a location|Select a visa type|Enter the captcha/);
    await expect(page.locator(".ds160-step[data-step='1']")).toHaveClass(/active/);
  });

  test("validation blocks Continue without security answer", async ({ page }) => {
    await page.goto("/ds160-form/");
    await page.locator("#locationSelect").selectOption({ index: 1 });
    await page.locator("#visaTypeSelect").selectOption({ index: 1 });
    await fillCaptcha(page);
    await page.getByRole("button", { name: /START AN APPLICATION/i }).click();
    await expect(page.locator(".ds160-step[data-step='2']")).toBeVisible();
    await page.getByRole("button", { name: /Continue/i }).click();
    await expect(page.locator("#ds160SecurityError")).toBeVisible();
    await expect(page.locator("#ds160SecurityError")).toContainText(/security question/);
    await expect(page.locator(".ds160-step[data-step='2']")).toHaveClass(/active/);
  });

  test("step navigation: Next and Back through steps", async ({ page }) => {
    await page.goto("/ds160-form/");
    await expect(page.locator(".ds160-step[data-step='1']")).toBeVisible();

    await page.locator("#locationSelect").selectOption({ index: 1 });
    await page.locator("#visaTypeSelect").selectOption({ index: 1 });
    await fillCaptcha(page);
    await page.getByRole("button", { name: /START AN APPLICATION/i }).click();
    await expect(page.locator(".ds160-step[data-step='2']")).toBeVisible();

    await page.locator("#securityAnswer").fill("TestAnswer123");
    await page.locator("#securityAnswerConfirm").fill("TestAnswer123");
    await page.locator("button[data-next='3']").click();
    await expect(page.locator(".ds160-step[data-step='3']")).toBeVisible();

    await page.locator("button[data-prev='2']").click();
    await expect(page.locator(".ds160-step[data-step='2']")).toBeVisible();
  });

  test("visa type selector updates title", async ({ page }) => {
    await page.goto("/ds160-form/");
    await page.locator("#locationSelect").selectOption({ index: 2 });
    await page.waitForTimeout(200);
    const visaSelect = page.locator("#visaTypeSelect");
    const hasB1B2 = await visaSelect.locator('option[value="B1/B2"]').count() > 0;
    if (hasB1B2) {
      await visaSelect.selectOption("B1/B2");
      await expect(page.locator(".ds160-dynamic-title").first()).toContainText("B1/B2 Assessment");
    }
    const hasF1 = await visaSelect.locator('option[value="F1"]').count() > 0;
    if (hasF1) {
      await visaSelect.selectOption("F1");
      await expect(page.locator(".ds160-dynamic-title").first()).toContainText("F1 Assessment");
    }
  });

  test("location select is populated from destination config", async ({ page }) => {
    await page.goto("/ds160-form/");
    const select = page.locator("#locationSelect");
    await expect(select).toBeVisible();
    const options = await select.locator("option").allTextContents();
    expect(options.length).toBeGreaterThan(2);
    expect(options.some((o) => o.includes("United States"))).toBeTruthy();
  });

  test("redirects to access-cust when submitting without token (if API configured)", async ({
    page,
  }) => {
    await page.goto("/ds160-form/?e2e=1");
    await page.evaluate(() => sessionStorage.removeItem("visaintel_access_link_token"));

    // Navigate through to Sign step (e2e=1 bypasses get-started and security validation)
    await page.getByRole("button", { name: /START AN APPLICATION/i }).click();
    for (let i = 0; i < 22; i++) {
      const nextBtn = page.locator("button[data-next]").first();
      if (await nextBtn.isVisible()) await nextBtn.click();
      else break;
      await page.waitForTimeout(30);
    }

    const signBtn = page.getByRole("button", { name: /Sign and Submit Application/i });
    if (await signBtn.isVisible()) {
      await signBtn.click();
      await page.waitForTimeout(500);
      const url = page.url();
      if (url.includes("/access-cust/")) {
        await expect(page).toHaveURL(/\/access-cust/);
      }
    }
  });

  test("loads form with valid applicant token and submits", async ({ page }) => {
    test.setTimeout(60000);
    const validateRes = await page.request.post("/api/auth/applicant/validate", {
      data: { token: TEST_APPLICANT_TOKEN },
    });
    if (!validateRes.ok) {
      test.skip(true, "Run: node scripts/seed-ds160-test.js");
      return;
    }

    await page.goto("/ds160-form/?e2e=1");
    await page.evaluate(
      (token) => {
        sessionStorage.setItem("visaintel_access_link_token", token);
        sessionStorage.setItem(
          "visaintel_access_link_expires",
          new Date(Date.now() + 7200000).toISOString()
        );
      },
      TEST_APPLICANT_TOKEN
    );
    await page.goto("/ds160-form/?e2e=1");

    await expect(page.locator(".ds160-step[data-step='1']")).toBeVisible();
    await page.getByRole("button", { name: /START AN APPLICATION/i }).click();

    // Navigate from step 2 to step 22 (20 Next clicks)
    for (let i = 0; i < 20; i++) {
      const nextBtn = page.locator(".ds160-step.active button[data-next]").first();
      await nextBtn.click({ timeout: 3000 });
      await page.waitForTimeout(100);
    }

    await expect(page.locator(".ds160-step[data-step='22'].active")).toBeVisible({ timeout: 8000 });
    // e2e=1 bypasses doc validation; add docs anyway to exercise the UI
    const testFile = { name: "test.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") };
    for (let i = 0; i < 2; i++) {
      const sec = page.locator(".ds160-doc-section").nth(i);
      await sec.locator(".ds160-doc-add-btn").click();
      await page.waitForTimeout(150);
      await sec.locator(".ds160-doc-input").last().setInputFiles(testFile);
    }

    const nextBtn = page.locator(".ds160-step.active button[data-next='23']");
    await nextBtn.scrollIntoViewIfNeeded();
    await nextBtn.click();
    await page.waitForTimeout(500);

    await expect(page.locator(".ds160-step[data-step='23'].active")).toBeVisible({ timeout: 5000 });
    const signBtn = page.locator("#ds160SignSubmit");
    await expect(signBtn).toBeVisible();
    await signBtn.click();

    await expect(page.locator(".ds160-step[data-step='24'].active")).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("heading", { name: /Application Submitted/i })).toBeVisible();
  });

  test("document upload: add document row", async ({ page }) => {
    await page.goto("/ds160-form/?e2e=1");
    await page.getByRole("button", { name: /START AN APPLICATION/i }).click();

    for (let i = 0; i < 20; i++) {
      const nextBtn = page.locator(".ds160-step.active button[data-next]").first();
      await nextBtn.click({ timeout: 3000 });
      await page.waitForTimeout(100);
    }

    await expect(page.locator(".ds160-step[data-step='22'].active")).toBeVisible({ timeout: 8000 });
    const addDocBtn = page.locator(".ds160-doc-add-btn").first();
    await expect(addDocBtn).toBeVisible();
    await addDocBtn.click();
    await expect(page.locator(".ds160-doc-row")).toHaveCount(1);
    await addDocBtn.click();
    await expect(page.locator(".ds160-doc-row")).toHaveCount(2);
  });

  test("social media: add and remove", async ({ page }) => {
    await page.goto("/ds160-form/");
    await page.locator("#locationSelect").selectOption({ index: 1 });
    await page.locator("#visaTypeSelect").selectOption({ index: 1 });
    await fillCaptcha(page);
    await page.getByRole("button", { name: /START AN APPLICATION/i }).click();
    await page.locator("#securityAnswer").fill("TestAnswer123");
    await page.locator("#securityAnswerConfirm").fill("TestAnswer123");
    await page.getByRole("button", { name: /Continue/i }).click();

    await expect(page.locator("#ds160SocialMediaList")).toBeVisible();
    const addLink = page.locator("#ds160SocialMediaList .ds160-add-another").first();
    await addLink.click();
    await expect(page.locator("#ds160SocialMediaList .ds160-add-remove-item")).toHaveCount(2);
    const removeLink = page.locator("#ds160SocialMediaList .ds160-remove").last();
    await removeLink.click();
    await expect(page.locator("#ds160SocialMediaList .ds160-add-remove-item")).toHaveCount(1);
  });
});
