"use client";
import { Botao, Cartao, Vazio } from "@/components/ui/basicos";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <Cartao>
      <Vazio titulo="Não foi possível carregar esta página" acao={<Botao variante="secundario" onClick={reset}>Tentar novamente</Botao>}>
        Ocorreu um erro ao buscar as informações. Se persistir, verifique a conexão com o banco de dados.
      </Vazio>
    </Cartao>
  );
}
