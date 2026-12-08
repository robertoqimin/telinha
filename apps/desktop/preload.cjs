// Ponte entre a janela (o app web) e o Electron. Só expõe o que o app precisa, nada de Node direto.
// O app usa isto em apps/mobile/src/cofre.web.ts.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('telinhaDesktop', {
  plataforma: process.platform,
  cofre: {
    ler: (chave) => ipcRenderer.invoke('cofre:ler', chave),
    gravar: (chave, valor) => ipcRenderer.invoke('cofre:gravar', chave, valor),
    apagar: (chave) => ipcRenderer.invoke('cofre:apagar', chave),
  },
});
