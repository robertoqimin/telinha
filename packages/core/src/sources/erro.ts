/** Erro com mensagem pronta para mostrar na tela. */
export class ErroAmigavel extends Error {}

export function mensagemDe(e: unknown, padrao = 'Algo deu errado. Tente de novo.') {
  return e instanceof ErroAmigavel ? e.message : padrao;
}
