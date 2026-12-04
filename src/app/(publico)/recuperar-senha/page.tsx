import type { Metadata } from "next";
import Link from "next/link";
import { FormRecuperar } from "@/components/auth/formularios";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function Recuperar() {
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Recuperar senha</h1>
      <p className="mb-5 text-sm text-tinta-suave">Enviaremos um link seguro para o e-mail da sua conta.</p>
      <FormRecuperar />
      <Link href="/login" className="mt-4 block text-center text-sm text-rosa-700 hover:underline">Voltar ao login</Link>
    </>
  );
}
