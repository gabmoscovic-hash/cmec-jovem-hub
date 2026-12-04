import { z } from "zod";
import { obterSessao } from "@/lib/auth";
import { podeUsarCeci } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { LIMITE_DIARIO_CECI, MODELO_CECI, PROMPT_CECI } from "@/lib/ceci";

const entrada = z.object({
  mensagens: z.array(z.object({ papel: z.enum(["eu", "ceci"]), texto: z.string().trim().min(1).max(2000) })).min(1).max(30),
});

const json = (corpo: unknown, status = 200) => Response.json(corpo, { status });

/** Conversa com a Ceci. A chave da IA fica só no servidor; nada da conversa é gravado. */
export async function POST(request: Request) {
  const sessao = await obterSessao();
  if (!sessao || !podeUsarCeci(sessao)) return json({ erro: "Entre no Hub para conversar com a Ceci." }, 401);

  const chave = process.env.ANTHROPIC_API_KEY;
  if (!chave) return json({ erro: "A Ceci ainda está sendo ativada. Volte em breve! 🦉" }, 503);

  const r = entrada.safeParse(await request.json().catch(() => null));
  if (!r.success) return json({ erro: "Mensagem inválida." }, 400);
  const historico = r.data.mensagens.slice(-12);
  if (historico[historico.length - 1].papel !== "eu") return json({ erro: "Mensagem inválida." }, 400);

  const supabase = await criarClienteServidor();
  const uso = await supabase.rpc("ceci_registrar_uso", { p_limite: LIMITE_DIARIO_CECI });
  if (uso.error) {
    const limite = uso.error.code === "P0001";
    return json({ erro: limite ? uso.error.message : "Não foi possível falar com a Ceci agora." }, limite ? 429 : 403);
  }

  // A API exige que a conversa comece pela usuária e alterne os papéis.
  const mensagens: { role: "user" | "assistant"; content: string }[] = [];
  for (const m of historico) {
    const role = m.papel === "eu" ? "user" : "assistant";
    if (!mensagens.length && role === "assistant") continue;
    const ultima = mensagens[mensagens.length - 1];
    if (ultima && ultima.role === role) ultima.content += `\n\n${m.texto}`;
    else mensagens.push({ role, content: m.texto });
  }

  try {
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": chave, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODELO_CECI, max_tokens: 700, system: PROMPT_CECI, messages: mensagens }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!resp.ok) {
      console.error("[ceci] erro da API", resp.status);
      return json({ erro: "A Ceci está descansando um pouquinho. Tente de novo em instantes." }, 502);
    }
    const dados = (await resp.json()) as { content?: { type: string; text?: string }[] };
    const texto = (dados.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
    return json({ texto: texto || "Hmm, não consegui responder agora. Pode reformular? 🦉", usadas: uso.data, limite: LIMITE_DIARIO_CECI });
  } catch {
    return json({ erro: "A Ceci demorou para responder. Tente de novo." }, 504);
  }
}
