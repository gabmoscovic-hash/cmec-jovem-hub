"use client";

import Link from "next/link";
import { useActionState } from "react";
import { LoaderCircle } from "lucide-react";
import clsx from "clsx";
import { entrar, redefinirSenha, solicitarRecuperacao } from "@/app/acoes/auth";
import { ESTADO_INICIAL, type EstadoForm } from "@/lib/estado-form";
import { classeBotao } from "@/components/ui/basicos";

function Mensagem({ estado }: { estado: EstadoForm }) {
  if (!estado.mensagem) return null;
  return <p role={estado.ok ? "status" : "alert"} className={clsx("rounded-lg px-3 py-2 text-sm", estado.ok ? "bg-verde-50 text-verde-700" : "bg-vermelho-50 text-vermelho-700")}>{estado.mensagem}</p>;
}

function Enviar({ pendente, rotulo }: { pendente: boolean; rotulo: string }) {
  return (
    <button type="submit" disabled={pendente} className={clsx(classeBotao("primario"), "w-full py-2.5")}>
      {pendente && <LoaderCircle className="size-4 animate-spin" aria-hidden />}{pendente ? "Aguarde…" : rotulo}
    </button>
  );
}

export function FormEntrar({ voltar }: { voltar?: string }) {
  const [estado, acao, pendente] = useActionState(entrar, ESTADO_INICIAL);
  return (
    <form action={acao} className="space-y-4">
      <input type="hidden" name="voltar" value={voltar ?? ""} />
      <div>
        <label htmlFor="email" className="mb-1 block text-[13px] font-medium">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={estado.valores?.email} className="campo" />
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <label htmlFor="senha" className="text-[13px] font-medium">Senha</label>
          <Link href="/recuperar-senha" className="text-xs text-rosa-700 hover:underline">Esqueci a senha</Link>
        </div>
        <input id="senha" name="senha" type="password" autoComplete="current-password" required className="campo" />
      </div>
      <Mensagem estado={estado} />
      <Enviar pendente={pendente} rotulo="Entrar" />
    </form>
  );
}

export function FormRecuperar() {
  const [estado, acao, pendente] = useActionState(solicitarRecuperacao, ESTADO_INICIAL);
  return (
    <form action={acao} className="space-y-4">
      <div>
        <label htmlFor="email" className="mb-1 block text-[13px] font-medium">E-mail cadastrado</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="campo" />
      </div>
      <Mensagem estado={estado} />
      <Enviar pendente={pendente} rotulo="Enviar link de redefinição" />
    </form>
  );
}

export function FormRedefinir() {
  const [estado, acao, pendente] = useActionState(redefinirSenha, ESTADO_INICIAL);
  return (
    <form action={acao} className="space-y-4">
      <div>
        <label htmlFor="senha" className="mb-1 block text-[13px] font-medium">Nova senha</label>
        <input id="senha" name="senha" type="password" autoComplete="new-password" minLength={10} required className="campo" aria-describedby="senha-ajuda" />
        <p id="senha-ajuda" className="mt-1 text-xs text-tinta-fraca">Mínimo de 10 caracteres.</p>
      </div>
      <div>
        <label htmlFor="confirmacao" className="mb-1 block text-[13px] font-medium">Confirme a nova senha</label>
        <input id="confirmacao" name="confirmacao" type="password" autoComplete="new-password" required className="campo" />
      </div>
      <Mensagem estado={estado} />
      <Enviar pendente={pendente} rotulo="Salvar nova senha" />
    </form>
  );
}
