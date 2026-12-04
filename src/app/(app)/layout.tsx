import { BarraLateral } from "@/components/layout/barra-lateral";
import { BarraSuperior } from "@/components/layout/barra-superior";
import { navegacaoPara } from "@/components/layout/navegacao";
import { exigirSessao } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const sessao = await exigirSessao(undefined, { permiteAssociada: true });
  const supabase = await criarClienteServidor();
  const { count } = await supabase.from("notificacoes").select("id", { count: "exact", head: true }).is("lida_em", null);
  return (
    <div className="min-h-screen">
      <BarraLateral grupos={navegacaoPara(sessao)} />
      <div className="lg:pl-64">
        <BarraSuperior sessao={sessao} naoLidas={count ?? 0} />
        <main id="conteudo" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
