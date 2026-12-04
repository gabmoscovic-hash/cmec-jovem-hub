import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { CabecalhoPagina, Cartao, Selo, Vazio } from "@/components/ui/basicos";

export const metadata: Metadata = { title: "Busca" };

export default async function Busca({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await exigirSessao();
  const termo = ((await searchParams).q ?? "").trim().slice(0, 80);
  const s = await criarClienteServidor();
  const { data, error } = termo.length >= 2 ? await s.rpc("busca_global", { p_termo: termo }) : { data: [], error: null };
  const res = (data ?? []) as { tipo: string; id: string; titulo: string; subtitulo: string | null; link: string }[];
  const unicos = [...new Map(res.map((r) => [`${r.tipo}-${r.id}`, r])).values()];
  return (
    <>
      <CabecalhoPagina titulo="Busca" descricao={termo ? `Resultados para “${termo}” (respeitando suas permissões).` : "Digite ao menos 2 caracteres na barra superior."} />
      <Cartao>
        {error ? <p className="p-5 text-sm text-vermelho-700">Não foi possível buscar agora.</p> : !unicos.length ? <Vazio icone={Search} titulo={termo ? "Nada encontrado" : "Nenhuma busca realizada"} /> : (
          <ul className="divide-y divide-linha">{unicos.map((r) => (
            <li key={`${r.tipo}-${r.id}`} className="flex items-center gap-3 px-5 py-3">
              <Selo tom="rosa">{r.tipo}</Selo>
              <Link href={r.link} className="font-medium hover:text-rosa-700">{r.titulo}</Link>
              {r.subtitulo && <span className="text-xs text-tinta-fraca">{r.subtitulo}</span>}
            </li>
          ))}</ul>
        )}
      </Cartao>
    </>
  );
}
