"use client";
import { Printer } from "lucide-react";
import { classeBotao } from "@/components/ui/basicos";

export function BotaoImprimir() {
  return <button type="button" onClick={() => window.print()} className={classeBotao("primario")}><Printer className="size-4" aria-hidden /> Imprimir ou salvar em PDF</button>;
}
