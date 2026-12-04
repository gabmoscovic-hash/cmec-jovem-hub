import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("Ceci — provedor de IA", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("sem chave, a Ceci fica desativada", async () => {
    vi.stubEnv("GROQ_API_KEY", ""); vi.stubEnv("ANTHROPIC_API_KEY", "");
    const { provedorCeci } = await import("@/lib/ceci");
    expect(provedorCeci()).toBeNull();
  });

  it("usa o Groq (gratuito) com o prompt da Ceci e raciocínio baixo", async () => {
    vi.stubEnv("GROQ_API_KEY", "chave-teste");
    const fetchFalso = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: " Oi! 🦉 " } }] })));
    vi.stubGlobal("fetch", fetchFalso);
    const { perguntarCeci } = await import("@/lib/ceci");
    expect(await perguntarCeci([{ role: "user", content: "Oi" }])).toBe("Oi! 🦉");
    const [url, init] = fetchFalso.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    const corpo = JSON.parse(init.body);
    expect(corpo.model).toBe("openai/gpt-oss-120b");
    expect(corpo.reasoning_effort).toBe("low");
    expect(corpo.messages[0].role).toBe("system");
    expect(corpo.messages[0].content).toContain("Ceci");
    expect(init.headers.authorization).toBe("Bearer chave-teste");
  });

  it("propaga o limite do provedor como http_429", async () => {
    vi.stubEnv("GROQ_API_KEY", "chave-teste");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 429 })));
    const { perguntarCeci } = await import("@/lib/ceci");
    await expect(perguntarCeci([{ role: "user", content: "Oi" }])).rejects.toThrow("http_429");
  });
});
