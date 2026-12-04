import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormRedefinir } from "@/components/auth/formularios";
import { obterSessao } from "@/lib/auth";

export const metadata: Metadata = { title: "Definir senha" };

export default async function Redefinir() {
  if (!(await obterSessao())) redirect("/login");
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Definir nova senha</h1>
      <p className="mb-5 text-sm text-tinta-suave">Escolha uma senha forte e exclusiva para o Hub.</p>
      <FormRedefinir />
    </>
  );
}
