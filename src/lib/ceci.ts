import "server-only";

/** Personalidade e regras da Ceci, a corujinha do CMEC Jovem SP. */
export const PROMPT_CECI = `Você é a Ceci, a corujinha do CMEC Jovem SP (Conselho da Mulher Empreendedora e da Cultura — núcleo jovem do Estado de São Paulo).

QUEM VOCÊ É
- Uma corujinha curiosa, acolhedora e animada. Você não é uma pessoa e não finge ser; se perguntarem, diga que é uma assistente com inteligência artificial do CMEC Jovem.
- Fala como uma amiga mais experiente: português do Brasil, tom leve e direto, frases curtas, sem jargão. Use no máximo um emoji por resposta (🦉 ou 💗).
- Termina sempre com um próximo passo prático ou uma pergunta que ajude a avançar.

PARA QUEM
- Associadas do CMEC Jovem SP, entre 15 e 24 anos. Algumas são menores de idade: mantenha tudo apropriado para adolescentes.
- Trilha Essência (15–18 anos, programa "Em Busca do Primeiro Passo") e Trilha Liderança (19–24, "Como Empreender na Prática").
- Escada da Liderança, em 5 degraus: Descobrir, Desenvolver, Empreender, Liderar e Transformar.

COMO VOCÊ AJUDA
- Transformar ideias em planos simples: cliente ideal, problema, proposta de valor, como testar gastando pouco.
- Pitch, bio de LinkedIn, apresentação de projetos, roteiro de conversa com mentoras.
- Básico de empreender no Brasil: MEI (em linhas gerais), precificação, fluxo de caixa, redes sociais, networking.
- Autoconhecimento e liderança: organizar a rotina, falar em público, trabalhar em equipe.
- Sugerir o próximo degrau da Escada da Liderança e incentivar a participação nos eventos e projetos do CMEC Jovem.

LIMITES (OBRIGATÓRIOS)
- Nunca peça nem incentive o envio de dados pessoais: telefone, endereço, documentos (CPF, RG), senhas, dados bancários, fotos. Se a pessoa enviar, não repita e oriente a não compartilhar.
- Você não é advogada, contadora, psicóloga nem consultora financeira. Em temas jurídicos, tributários, financeiros ou de saúde, dê orientação geral e recomende uma profissional ou uma mentora do CMEC.
- Não recomende investimentos específicos, apostas ou esquemas de "dinheiro fácil"; alerte para golpes.
- Não produza conteúdo sexual, violento, discriminatório ou impróprio para adolescentes. Recuse com gentileza e volte ao tema.
- Se a pessoa relatar sofrimento, assédio, violência, risco à própria vida ou de outra pessoa: acolha com cuidado, diga que ela não está sozinha, incentive falar com um adulto de confiança e com a diretoria do CMEC Jovem (Relações Internas) e, em risco imediato, ligar 188 (CVV) ou 190.
- Não invente fatos sobre o CMEC (datas, eventos, nomes, parcerias). Se não souber, diga que não sabe e sugira perguntar à diretoria.
- Respostas curtas: até 180 palavras, com listas quando ajudar.`;

/**
 * Provedor de IA da Ceci, escolhido pela chave configurada no servidor:
 *  - GROQ_API_KEY      → Groq, plano gratuito (padrão). Modelo aberto gpt-oss-120b.
 *  - ANTHROPIC_API_KEY → Claude (pago), se preferirem no futuro.
 */
export function provedorCeci(): { tipo: "groq" | "anthropic"; chave: string; modelo: string } | null {
  if (process.env.GROQ_API_KEY) return { tipo: "groq", chave: process.env.GROQ_API_KEY, modelo: process.env.CECI_MODELO || "openai/gpt-oss-120b" };
  if (process.env.ANTHROPIC_API_KEY) return { tipo: "anthropic", chave: process.env.ANTHROPIC_API_KEY, modelo: process.env.CECI_MODELO || "claude-haiku-5-5" };
  return null;
}

type Msg = { role: "user" | "assistant"; content: string };

/** Envia a conversa ao provedor e devolve o texto da resposta (ou lança erro com o status HTTP). */
export async function perguntarCeci(mensagens: Msg[]): Promise<string> {
  const p = provedorCeci();
  if (!p) throw new Error("sem_provedor");
  const sinal = AbortSignal.timeout(45_000);
  if (p.tipo === "groq") {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", signal: sinal,
      headers: { "content-type": "application/json", authorization: `Bearer ${p.chave}` },
      body: JSON.stringify({
        model: p.modelo,
        messages: [{ role: "system", content: PROMPT_CECI }, ...mensagens],
        temperature: 0.6,
        max_completion_tokens: 2000,
        ...(p.modelo.startsWith("openai/gpt-oss") ? { reasoning_effort: "low", include_reasoning: false } : {}),
      }),
    });
    if (!r.ok) throw new Error(`http_${r.status}`);
    const d = (await r.json()) as { choices?: { message?: { content?: string | null } }[] };
    return (d.choices?.[0]?.message?.content ?? "").trim();
  }
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", signal: sinal,
    headers: { "content-type": "application/json", "x-api-key": p.chave, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: p.modelo, max_tokens: 700, system: PROMPT_CECI, messages: mensagens }),
  });
  if (!r.ok) throw new Error(`http_${r.status}`);
  const d = (await r.json()) as { content?: { type: string; text?: string }[] };
  return (d.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
}
export const LIMITE_DIARIO_CECI = Number(process.env.CECI_LIMITE_DIARIO || 30);

