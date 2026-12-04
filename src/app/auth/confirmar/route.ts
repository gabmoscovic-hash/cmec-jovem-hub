import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { criarClienteServidor } from "@/lib/supabase/server";

/** Confirma links de convite e de recuperação de senha enviados pelo Supabase Auth. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const tipo = searchParams.get("type") as EmailOtpType | null;
  const codigo = searchParams.get("code");
  const proximo = searchParams.get("proximo") ?? "/";
  const destino = proximo.startsWith("/") && !proximo.startsWith("//") ? proximo : "/";
  const supabase = await criarClienteServidor();

  let erro = true;
  if (tokenHash && tipo) erro = Boolean((await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash })).error);
  else if (codigo) erro = Boolean((await supabase.auth.exchangeCodeForSession(codigo)).error);

  const url = new URL(erro ? "/login?erro=link" : destino, request.url);
  return NextResponse.redirect(url);
}
