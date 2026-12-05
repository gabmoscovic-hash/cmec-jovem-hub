import { TratarLinkDoEmail } from "@/components/auth/link-do-email";

export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-gradient-to-b from-rosa-50 to-fundo px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-xl bg-rosa-600 text-sm font-bold text-white" aria-hidden>CJ</span>
          <p className="mt-3 text-lg font-semibold tracking-tight">CMEC Jovem Hub</p>
          <p className="text-xs text-tinta-fraca">Conselho da Mulher Empreendedora e da Cultura · Núcleo Jovem SP</p>
        </div>
        <div className="rounded-2xl border border-linha bg-superficie p-6 shadow-sm"><TratarLinkDoEmail />{children}</div>
        <p className="mt-6 text-center text-xs text-tinta-fraca">Acesso restrito à equipe autorizada.</p>
      </div>
    </main>
  );
}
