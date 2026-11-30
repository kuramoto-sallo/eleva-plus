import { expect, test } from "@playwright/test";

test("página inicial carrega com o título do programa", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/ELEVE\+/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ELEVE+");
});

test("cabeçalhos de segurança estão presentes", async ({ request }) => {
  const response = await request.get("/");
  const headers = response.headers();
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("sem rolagem lateral no celular", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});

test("alvos de toque têm pelo menos 44 px no celular e no tablet", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "desktop", "regra de toque vale para telas touch");
  await page.goto("/");
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("a, button, input, select, textarea")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        // Ignora o que não aparece (ex.: link "Pular para o conteúdo" fora de foco).
        if (r.width <= 1 || r.height <= 1 || el.closest("[aria-hidden=true]")) return false;
        return r.width < 44 || r.height < 44;
      })
      .map((el) => `${el.tagName} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)}"`),
  );
  expect(small).toEqual([]);
});
