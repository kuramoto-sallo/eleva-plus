import type { BeforeSendEvent } from "@vercel/analytics/next";

// Rotas que não entram na contagem de acessos: a área do RH e o login.
const ROTAS_IGNORADAS = ["/admin", "/auth"];

/**
 * Filtra o que vai para o Vercel Web Analytics.
 * - Ignora a área do RH, para contar só candidatos.
 * - Remove query string e âncora da URL, para nunca enviar parâmetros (LGPD: nada de dado pessoal em URL).
 */
export function prepararEvento(event: BeforeSendEvent): BeforeSendEvent | null {
  const url = new URL(event.url);
  const ignorada = ROTAS_IGNORADAS.some((rota) => url.pathname === rota || url.pathname.startsWith(`${rota}/`));
  if (ignorada) return null;
  return { ...event, url: `${url.origin}${url.pathname}` };
}
