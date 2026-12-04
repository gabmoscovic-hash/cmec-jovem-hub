import Link from "next/link";
import { Bell, LogOut, Plus, Search } from "lucide-react";
import { sair } from "@/app/acoes/auth";
import type { Sessao } from "@/lib/auth";
import { podeEditar, podeEditarAssociadas, podeEditarEventos, podeEditarParcerias, podeEditarMarketing, podeEditarInternas, podeCriarProjeto, ROTULO_PAPEL, ROTULO_AREA } from "@/lib/permissoes";

export function BarraSuperior({ sessao, naoLidas }: { sessao: Sessao; naoLidas: number }) {
  const atalhos = [
    podeEditarAssociadas(sessao) && { href: "/associadas/nova", rotulo: "Cadastrar associada" },
    podeCriarProjeto(sessao) && { href: "/projetos/novo", rotulo: "Criar projeto" },
    podeEditar(sessao) && { href: "/tarefas?nova=1#nova-tarefa", rotulo: "Criar tarefa" },
    podeEditarEventos(sessao) && { href: "/eventos/novo", rotulo: "Registrar evento" },
    podeEditarParcerias(sessao) && { href: "/parcerias?nova=1#nova-parceria", rotulo: "Cadastrar parceria" },
    podeEditarParcerias(sessao) && { href: "/oportunidades?nova=1#nova-oportunidade", rotulo: "Publicar oportunidade" },
    podeEditarInternas(sessao) && { href: "/reunioes?nova=1#nova-reuniao", rotulo: "Registrar reunião" },
    podeEditarInternas(sessao) && { href: "/whatsapp#gerar", rotulo: "Mensagem para o grupo" },
    podeEditarMarketing(sessao) && { href: "/redes-sociais#registrar", rotulo: "Registrar números das redes" },
    { href: "/relatorios", rotulo: "Gerar relatório" },
  ].filter(Boolean) as { href: string; rotulo: string }[];
  const iniciais = sessao.nome.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");

  return (
    <header className="nao-imprimir sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-linha bg-superficie/90 pl-16 pr-4 backdrop-blur lg:px-8">
      {sessao.papel === "associada" ? <div className="flex-1" /> : <form action="/busca" method="get" role="search" className="relative max-w-md flex-1">
        <label htmlFor="busca-global" className="sr-only">Buscar no Hub</label>
        <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-tinta-fraca" aria-hidden />
        <input id="busca-global" name="q" type="search" placeholder="Buscar associadas, projetos, eventos…" minLength={2}
          className="campo h-9 bg-fundo py-1.5 pl-9 text-sm" />
      </form>}
      <div className="ml-auto flex items-center gap-1.5">
        {sessao.papel !== "associada" && <details className="relative">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-lg bg-rosa-600 px-3 py-2 text-sm font-medium text-white hover:bg-rosa-700">
            <Plus className="size-4" aria-hidden /><span className="hidden sm:inline">Novo</span><span className="sr-only sm:hidden">Ações rápidas</span>
          </summary>
          <ul className="absolute right-0 mt-2 w-56 rounded-xl border border-linha bg-superficie p-1.5 shadow-lg">
            {atalhos.map((a) => (
              <li key={a.href}><Link href={a.href} className="block rounded-lg px-3 py-2 text-sm text-tinta hover:bg-rosa-50">{a.rotulo}</Link></li>
            ))}
          </ul>
        </details>}
        {sessao.papel !== "associada" && <Link href="/notificacoes" className="relative rounded-lg p-2 text-tinta-suave hover:bg-fundo" aria-label={`Notificações${naoLidas ? `: ${naoLidas} não lidas` : ""}`}>
          <Bell className="size-5" aria-hidden />
          {naoLidas > 0 && <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-rosa-600 px-1 text-[10px] font-semibold text-white">{naoLidas > 9 ? "9+" : naoLidas}</span>}
        </Link>}
        <details className="relative">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg p-1 pr-2 hover:bg-fundo">
            <span className="grid size-8 place-items-center rounded-full bg-rosa-100 text-xs font-semibold text-rosa-700" aria-hidden>{iniciais}</span>
            <span className="hidden text-left leading-tight md:block">
              <span className="block max-w-[160px] truncate text-sm font-medium text-tinta">{sessao.nome}</span>
              <span className="block text-[11px] text-tinta-fraca">{sessao.area && sessao.papel !== "presidencia" ? `VP ${ROTULO_AREA[sessao.area]}` : ROTULO_PAPEL[sessao.papel]}</span>
            </span>
          </summary>
          <div className="absolute right-0 mt-2 w-60 rounded-xl border border-linha bg-superficie p-1.5 shadow-lg">
            <p className="px-3 py-2 text-xs text-tinta-fraca">{sessao.email}</p>
            <Link href="/redefinir-senha" className="block rounded-lg px-3 py-2 text-sm text-tinta hover:bg-rosa-50">Alterar senha</Link>
            <form action={sair}>
              <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-tinta hover:bg-rosa-50">
                <LogOut className="size-4" aria-hidden /> Sair
              </button>
            </form>
          </div>
        </details>
      </div>
    </header>
  );
}
