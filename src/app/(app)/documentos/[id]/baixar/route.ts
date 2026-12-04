import { NextResponse } from "next/server";
import { obterSessao } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";

/** Gera um link temporário (60 s) para o arquivo, após checar acesso via RLS. Arquivos nunca ficam públicos. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessao = await obterSessao();
  if (!sessao || sessao.papel === "sem_acesso") return new Response("Sem permissão.", { status: 403 });
  const { id } = await params;
  const s = await criarClienteServidor();
  const { data: doc } = await s.from("documentos").select("storage_path, url_externa").eq("id", id).maybeSingle();
  if (!doc) return new Response("Documento não encontrado ou sem acesso.", { status: 404 });
  if (!doc.storage_path) return NextResponse.redirect(doc.url_externa!);
  const { data, error } = await s.storage.from("documentos").createSignedUrl(doc.storage_path, 60, { download: true });
  if (error || !data) return new Response("Não foi possível gerar o link do arquivo.", { status: 500 });
  return NextResponse.redirect(data.signedUrl);
}
