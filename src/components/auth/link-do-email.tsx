"use client";

import { useEffect, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/cliente";

/**
 * Convites e recuperações enviados pelo e-mail padrão do Supabase chegam com a sessão
 * no fragmento da URL (#access_token=…&type=invite). Aqui a sessão é aberta e a pessoa
 * segue para definir a própria senha. O fragmento nunca vai ao servidor.
 */
export function TratarLinkDoEmail() {
  const [status, setStatus] = useState<"nada" | "entrando" | "erro">("nada");

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const p = new URLSearchParams(hash);
    const limpar = () => window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (p.get("error")) {
      limpar();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reflete o resultado do link
      setStatus("erro");
      return;
    }
    const access_token = p.get("access_token");
    const refresh_token = p.get("refresh_token");
    if (!access_token || !refresh_token) return;
    setStatus("entrando");
    const tipo = p.get("type");
    criarClienteNavegador().auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      limpar();
      if (error) { setStatus("erro"); return; }
      window.location.replace(tipo === "invite" || tipo === "recovery" ? "/redefinir-senha" : "/");
    });
  }, []);

  if (status === "entrando") return <p role="status" className="mb-4 rounded-lg bg-rosa-50 px-3 py-2 text-sm text-rosa-700">Validando o seu convite…</p>;
  if (status === "erro") return <p role="alert" className="mb-4 rounded-lg bg-ambar-50 px-3 py-2 text-sm text-ambar-700">Este link expirou ou já foi usado. Peça um novo convite à presidência ou use “Esqueci a senha”.</p>;
  return null;
}
