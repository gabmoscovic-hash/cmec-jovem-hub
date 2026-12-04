export type EstadoForm = {
  ok: boolean;
  mensagem?: string;
  erros?: Record<string, string>;
  valores?: Record<string, string>;
  /** muda a cada envio bem-sucedido, para o cliente reagir (limpar formulário). */
  marca?: number;
};
export const ESTADO_INICIAL: EstadoForm = { ok: false };
export type AcaoForm = (estado: EstadoForm, fd: FormData) => Promise<EstadoForm>;
