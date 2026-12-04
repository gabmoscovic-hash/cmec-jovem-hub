import Link from "next/link";
export default function NaoEncontrado() {
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <p className="text-sm font-medium text-rosa-600">404</p>
        <h1 className="mt-1 text-xl font-semibold">Registro ou página não encontrada</h1>
        <p className="mt-1 text-sm text-tinta-suave">Ele pode ter sido removido ou você pode não ter acesso a ele.</p>
        <Link href="/" className="mt-4 inline-block text-sm font-medium text-rosa-700 hover:underline">Voltar à visão geral</Link>
      </div>
    </main>
  );
}
