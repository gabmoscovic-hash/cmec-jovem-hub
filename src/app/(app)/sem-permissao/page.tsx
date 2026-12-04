import { ShieldOff } from "lucide-react";
import { Cartao, LinkBotao, Vazio } from "@/components/ui/basicos";

export default function SemPermissao() {
  return (
    <Cartao>
      <Vazio icone={ShieldOff} titulo="Você não tem permissão para acessar esta área"
        acao={<LinkBotao href="/" variante="secundario">Voltar à visão geral</LinkBotao>}>
        O acesso depende do seu papel no sistema. Se precisar dele, fale com a presidência ou a administradora do sistema.
      </Vazio>
    </Cartao>
  );
}
