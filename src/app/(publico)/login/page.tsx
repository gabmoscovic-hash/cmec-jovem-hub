import type { Metadata } from "next";
import { FormEntrar } from "@/components/auth/formularios";
import { Aviso } from "@/components/ui/basicos";

export const metadata: Metadata = { title: "Entrar" };

export default async function Login({ searchParams }: { searchParams: Promise<{ voltar?: string; erro?: string }> }) {
  const { voltar, erro } = await searchParams;
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Entrar</h1>
      <p className="mb-5 text-sm text-tinta-suave">Use o e-mail e a senha do seu convite.</p>
      {erro === "link" && <div className="mb-4"><Aviso tom="ambar">O link expirou ou já foi utilizado. Solicite um novo.</Aviso></div>}
      <FormEntrar voltar={voltar} />
    </>
  );
}
