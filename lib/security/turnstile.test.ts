// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { verifyTurnstile } from "./turnstile";

describe("verifyTurnstile", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("recusa sem lançar quando falta o segredo em produção", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(verifyTurnstile("token")).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("aceita quando a Cloudflare confirma", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "segredo");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ success: true })),
    );
    await expect(verifyTurnstile("token", "203.0.113.1")).resolves.toBe(true);
  });

  it("recusa sem token", async () => {
    await expect(verifyTurnstile(undefined)).resolves.toBe(false);
  });
});
