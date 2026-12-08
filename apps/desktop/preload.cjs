// Ponte entre a janela (o app web) e o Electron. Só expõe o que o app precisa, nada de Node direto.
// O app usa isto nos arquivos *.web.ts de apps/mobile/src (cofre.web.ts, tocadorExterno.web.ts).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('telinhaDesktop', {
  plataforma: process.platform,
  /** Abre um vídeo no mpv ou no VLC. Devolve o nome do player, ou null se não há nenhum. */
  tocarFora: (url, opcoes) => ipcRenderer.invoke('tocar-fora', url, opcoes),
  biblioteca: {
    /** Abre o seletor de arquivos. Devolve [{ caminho, nome, tamanho }] ou null se cancelar. */
    escolher: () => ipcRenderer.invoke('biblioteca:escolher'),
    existe: (nome) => ipcRenderer.invoke('biblioteca:existe', nome),
    gravar: (nome, bytes) => ipcRenderer.invoke('biblioteca:gravar', nome, bytes),
    apagar: (nome) => ipcRenderer.invoke('biblioteca:apagar', nome),
    apagarTudo: () => ipcRenderer.invoke('biblioteca:apagar-tudo'),
  },
  cofre: {
    ler: (chave) => ipcRenderer.invoke('cofre:ler', chave),
    gravar: (chave, valor) => ipcRenderer.invoke('cofre:gravar', chave, valor),
    apagar: (chave) => ipcRenderer.invoke('cofre:apagar', chave),
  },
});
