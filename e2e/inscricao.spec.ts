import { expect, test } from "@playwright/test";

// Dados fictícios (CLAUDE.md, LGPD).

test("as seções aparecem na ordem definida em 29/11/2026", async ({ page }) => {
  await page.goto("/");
  // Só os títulos visíveis: algumas seções têm uma versão para celular e outra para telas maiores.
  const titles = await page.locator("main section h2").filter({ visible: true }).allTextContents();
  expect(titles).toEqual([
    "Uma história de evolução. Um futuro de oportunidades.",
    "Seu futuro começa aqui.",
    "Sua trilha de desenvolvimento começa aqui.",
    "O que você precisa para decolar?",
    "Benefícios para acompanhar sua jornada.",
    "Seu caminho até o ELEVE+.",
    "Pronto para decolar?",
  ]);
});

test("etapa 1 mostra os erros com aria-invalid e resumo", async ({ page }) => {
  await page.goto("/#inscricao");
  await page.getByRole("button", { name: "Continuar" }).click();
  const alert = page.locator("form").getByRole("alert");
  await expect(alert).toContainText("Nome completo");
  await expect(page.locator("form").getByLabel("Nome completo")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Etapa 1 de 4")).toBeVisible();
});

test("percorre as 4 etapas e bloqueia idade e formatura fora das regras", async ({ page }) => {
  await page.goto("/#inscricao");
  await page.locator("form").getByLabel("Nome completo").fill("Maria Teste da Silva");
  await page.locator("form").getByLabel("Data de nascimento").fill("2012-12-31");
  await page.locator("form").getByLabel("E-mail").fill("maria.teste@example.com");
  await page.locator("form").getByLabel("Telefone/WhatsApp com DDD").fill("62999990000");
  await expect(page.locator("form").getByLabel("Telefone/WhatsApp com DDD")).toHaveValue("(62) 99999-0000");
  await page.locator("form").getByLabel("Cidade").fill("Goiânia");
  await page.locator("form").getByLabel("Estado (UF)").selectOption("GO");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("16 anos ou mais");

  await page.locator("form").getByLabel("Data de nascimento").fill("2004-05-10");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.locator("form").getByRole("heading", { name: "Formação" })).toBeFocused();
  await page.locator("form").getByLabel("Instituição de ensino").fill("Universidade Exemplo");
  await page.locator("form").getByLabel("Curso").fill("Administração");
  await page.locator("form").getByLabel("Semestre/período atual").selectOption("5");
  await page.locator("form").getByLabel("Mês").selectOption("6");
  await page.locator("form").getByLabel("Ano").selectOption("2027");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("entre dezembro de 2027 e dezembro de 2028");
  await expect(page.locator("form").getByLabel("Ano").locator("option:not([value=''])")).toHaveText(["2027", "2028"]);

  await page.locator("form").getByLabel("Mês").selectOption("12");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.locator("form").getByRole("heading", { name: "Interesses e currículo" })).toBeFocused();
  await page
    .locator("form")
    .getByLabel(/Operações/)
    .check();
  await page.locator("form").getByLabel("Manhã").check();
  await page
    .locator("form")
    .getByLabel("Currículo em PDF")
    .setInputFiles({
      name: "curriculo.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4 teste"),
    });
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.locator("form").getByRole("heading", { name: "Vídeo e envio" })).toBeFocused();
  await page.locator("form").getByLabel("Link do YouTube").check();
  await page.locator("form").getByLabel("Link do vídeo no YouTube").fill("https://youtu.be/teste");
  await page
    .locator("form")
    .getByLabel(/Li e aceito/)
    .check();
  // O envio real depende do Supabase e do Turnstile; aqui só conferimos que a última etapa está pronta.
  await expect(page.getByRole("button", { name: "Enviar minha inscrição" })).toBeEnabled();
});
