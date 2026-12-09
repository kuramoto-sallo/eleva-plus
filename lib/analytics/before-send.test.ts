import { describe, expect, it } from "vitest";
import { prepararEvento } from "./before-send";

const pageview = (url: string) => ({ type: "pageview" as const, url });

describe("prepararEvento", () => {
  it("mantém as páginas públicas", () => {
    expect(prepararEvento(pageview("https://eleve.exemplo.com/"))).toEqual(pageview("https://eleve.exemplo.com/"));
    expect(prepararEvento(pageview("https://eleve.exemplo.com/privacidade"))).toEqual(
      pageview("https://eleve.exemplo.com/privacidade"),
    );
  });

  it("ignora a área do RH e o login", () => {
    expect(prepararEvento(pageview("https://eleve.exemplo.com/admin"))).toBeNull();
    expect(prepararEvento(pageview("https://eleve.exemplo.com/admin/inscricoes/123"))).toBeNull();
    expect(prepararEvento(pageview("https://eleve.exemplo.com/auth/callback?code=x"))).toBeNull();
  });

  it("não confunde rotas que só começam com o mesmo texto", () => {
    expect(prepararEvento(pageview("https://eleve.exemplo.com/administracao"))).not.toBeNull();
  });

  it("remove query string e âncora", () => {
    expect(prepararEvento(pageview("https://eleve.exemplo.com/?email=a%40b.com&utm_source=x#inscricao"))).toEqual(
      pageview("https://eleve.exemplo.com/"),
    );
  });
});
