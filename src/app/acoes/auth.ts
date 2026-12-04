"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import type { EstadoForm } from "@/lib/estado-form";

const credenciais = z.object({
  email: z.email("Informe um e-mail válido."),
  senha: z.string().min(1, "Informe a senha."),
});

export async function entrar(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const r = credenciais.safeParse({ email: fd.get("email"), senha: fd.get("senha") });
  const valores = { email: String(fd.get("email") ?? "") };
  if (!r.success) return { ok: false, mensagem: r.error.issues[0].message, valores };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email: r.data.email, password: r.data.senha });
  // Mensagem genérica: não revela se o e-mail existe.
  if (error) return { ok: false, mensagem: "E-mail ou senha incorretos, ou acesso ainda não liberado.", valores };
  const voltar = String(fd.get("voltar") ?? "");
  redirect(voltar.startsWith("/") && !voltar.startsWith("//") ? voltar : "/");
}

export async function sair() {
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function solicitarRecuperacao(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const r = z.email().safeParse(fd.get("email"));
  if (!r.success) return { ok: false, mensagem: "Informe um e-mail válido." };
  const supabase = await criarClienteServidor();
  await supabase.auth.resetPasswordForEmail(r.data, { redirectTo: `${env.siteUrl()}/auth/confirmar?proximo=/redefinir-senha` });
  // Mesma resposta em qualquer caso, para não revelar contas existentes.
  return { ok: true, mensagem: "Se houver uma conta com este e-mail, você receberá um link para redefinir a senha." };
}

export async function redefinirSenha(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const senha = String(fd.get("senha") ?? "");
  if (senha.length < 10) return { ok: false, mensagem: "Use uma senha com pelo menos 10 caracteres." };
  if (senha !== fd.get("confirmacao")) return { ok: false, mensagem: "As senhas não coincidem." };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) return { ok: false, mensagem: "Não foi possível alterar a senha. Solicite um novo link." };
  redirect("/");
}
