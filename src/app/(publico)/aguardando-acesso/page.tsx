import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { sair } from "@/app/acoes/auth";
import { obterSessao } from "@/lib/auth";
import { classeBotao } from "@/components/ui/basicos";

export const metadata: Metadata = { title: "Aguardando autorização" };

export default async function Aguardando() {
  const s = await obterSessao();
  if (!s) redirect("/login");
  if (s.papel !== "sem_acesso") redirect("/");
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Acesso aguardando autorização</h1>
      <p className="mb-5 text-sm text-tinta-suave">
        Sua conta ({s.email}) foi criada, mas ainda não recebeu um papel no sistema. A presidência ou a
        administradora do sistema precisa liberar o acesso.
      </p>
      <form action={sair}><button className={classeBotao("secundario") + " w-full"}>Sair</button></form>
    </>
  );
}
