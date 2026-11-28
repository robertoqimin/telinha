// expo-file-system de mentira: arquivos em memória, para os testes no Node.
export const discos = new Map();
export const Paths = { document: '/doc', cache: '/cache' };
export class Directory {
  constructor(pai, nome) { this.uri = `${pai.uri ?? pai}/${nome}`; }
  get exists() { return true; }
  create() {}
}
export class File {
  constructor(pai, nome) { this.uri = nome ? `${pai.uri ?? pai}/${nome}` : pai; }
  get exists() { return discos.has(this.uri); }
  create() { discos.set(this.uri, ''); }
  write(t) { discos.set(this.uri, t); }
  async text() { return discos.get(this.uri); }
  delete() { discos.delete(this.uri); }
}
