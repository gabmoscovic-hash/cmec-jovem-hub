import type { Metadata } from "next";
export const metadata: Metadata = { title: "Configuração pendente" };

export default function ConfiguracaoPendente() {
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Configuração pendente</h1>
      <p className="text-sm text-tinta-suave">
        O Hub ainda não está conectado ao banco de dados. Defina <code>NEXT_PUBLIC_SUPABASE_URL</code> e
        <code> NEXT_PUBLIC_SUPABASE_ANON_KEY</code> conforme o README e reinicie a aplicação.
      </p>
    </>
  );
}
