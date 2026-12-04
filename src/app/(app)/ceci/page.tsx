import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { podeUsarCeci } from "@/lib/permissoes";
import { Aviso, Cartao } from "@/components/ui/basicos";
import { ConversaCeci } from "@/components/conversa-ceci";

export const metadata: Metadata = { title: "Ceci, a corujinha" };

const CARTOES = [
  { titulo: "Como a Ceci ajuda", itens: ["Transformar ideia em plano e testar gastando pouco.", "Pitch, bio do LinkedIn e apresentação de projetos.", "Básico de empreender: MEI, preço, caixa, redes sociais.", "Seu próximo degrau na Escada da Liderança."] },
  { titulo: "O que ela não faz", itens: ["Não pede dados pessoais: não envie telefone, endereço, documentos ou senhas.", "Não substitui advogada, contadora ou psicóloga.", "Assuntos sérios: fale com a diretoria (Relações Internas)."] },
];

export default async function Ceci() {
  const sessao = await exigirSessao(podeUsarCeci, { permiteAssociada: true });
  return (
    <>
      <section className="mb-6 flex flex-wrap items-center gap-6 rounded-2xl border border-rosa-200 bg-gradient-to-br from-rosa-50 to-superficie px-6 py-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ceci.svg" alt="Ceci, a corujinha do CMEC Jovem" width={120} height={132} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-rosa-600">Assistente do CMEC Jovem SP</p>
          <h1 className="mt-1 text-2xl font-bold">Oi! Eu sou a Ceci 🦉</h1>
          <p className="mt-1 max-w-2xl text-[15px] text-tinta-suave">A corujinha do CMEC Jovem. Estou aqui para te ajudar a tirar ideias do papel: montar um plano, preparar um pitch, entender o básico de empreender e descobrir o seu próximo passo na Escada da Liderança.</p>
        </div>
      </section>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2"><ConversaCeci nome={sessao.nome.split(" ")[0]} /></div>
        <aside className="space-y-4">
          {CARTOES.map((c) => (
            <Cartao key={c.titulo} titulo={c.titulo}>
              <ul className="list-disc space-y-1 py-4 pl-9 pr-5 text-sm text-tinta-suave">{c.itens.map((i) => <li key={i}>{i}</li>)}</ul>
            </Cartao>
          ))}
          <Aviso tom="ambar">A Ceci usa inteligência artificial e pode errar. As conversas não ficam salvas no Hub; o texto é processado por um provedor de IA externo (Groq) só para gerar a resposta. Não envie dados pessoais.</Aviso>
        </aside>
      </div>
    </>
  );
}
