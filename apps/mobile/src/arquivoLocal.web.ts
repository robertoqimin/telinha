// Versão web/desktop de arquivoLocal.ts. Na web o DocumentPicker devolve um endereço blob:,
// que se lê com fetch; e "entregar" um arquivo é baixá-lo.

export async function lerTexto(uri: string) {
  return (await fetch(uri)).text();
}

export async function lerBytes(uri: string) {
  return new Uint8Array(await (await fetch(uri)).arrayBuffer());
}

/** Baixa o .json (o navegador ou o desktop pergunta onde salvar, conforme a configuração). */
export async function entregarJson(_prefixo: string, nome: string, texto: string, _titulo: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
