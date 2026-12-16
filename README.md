# Telinha

App de TV para Android e iPhone, feito com React Native e Expo. Reúne num lugar só:

- **TV aberta ao vivo**, a partir de listas IPTV públicas e legais (a lista padrão é a de canais gratuitos do Brasil do [iptv-org](https://github.com/iptv-org/iptv));
- **Biblioteca** com vídeos e áudios do celular, servidores **Jellyfin** e add-ons do **Stremio**;
- **Programação** ("Agora passando") dos principais canais.

O app não vem com nenhum servidor ou add-on de conteúdo. Use apenas fontes que você tem direito de assistir.

## Funcionalidades

**Início**
- Busca geral: canais, vídeos do celular, Jellyfin e Stremio numa grade só (sem precisar de acento).
- "Continue assistindo" com canais, vídeos, séries e filmes, incluindo o que foi começado em outro aparelho no Jellyfin.
- Faixas por categoria de canais misturadas com as faixas das fontes.

**Canais e player**
- Lista agrupada por categoria, com ponto de "no ar", programa atual e barra de progresso.
- Verificação automática de quais canais estão no ar (até 1000 por vez), que funciona com ou sem internet.
- Player com selo AO VIVO, link reserva automático quando o principal cai, e gestos: ← → troca de canal, ↑ programação, ↓ lista de canais.
- Toque longo num canal: status, programação do dia, favoritar e compartilhar.
- Listas adicionadas por link, arquivo `.m3u` ou QR code.

**Biblioteca**
- Vídeos e áudios importados do celular, que tocam sem internet e continuam de onde pararam.
- Jellyfin: bibliotecas, séries e episódios, busca e progresso enviado ao servidor.
- Stremio: catálogos, detalhes, escolha de link e legendas.

**Ajustes**
- Tema claro, escuro ou igual ao celular; tamanho e idioma da legenda.
- Qualidade nos dados móveis: limite (720p, 480p ou 360p) que entra sozinho fora do Wi-Fi, para economizar internet. Vale para canais com várias qualidades e Jellyfin; nos add-ons, os links mais leves vêm primeiro. O player mostra a resolução do vídeo e, onde há versões, um menu ⚙ de qualidade.
- Aviso de nova versão: uma vez por dia o app confere a última Release no GitHub e mostra uma faixa no Início com o botão Baixar (o APK no Android, o instalador no Windows, a página da Release no Linux). Em Ajustes → Sobre dá para procurar na hora.
- Backup em arquivo `.json` (exportar e restaurar, juntando ou substituindo).
- A rotação segue a do celular e nunca fica de cabeça para baixo.

## Instalar

Baixe o APK na página de [Releases](https://github.com/robertoqimin/telinha/releases) e abra no Android (permita "instalar apps desconhecidos"). Dá para instalar por cima de uma versão anterior sem perder listas e favoritos.

## Rodar o projeto

Requisitos: Node 22+ e o app **Expo Go** no celular.

```bash
npm install
npm run dev        # servidor com túnel; leia o QR code com o Expo Go
```

Na mesma rede Wi-Fi também funciona `npm start`. Com o emulador do Android Studio aberto, aperte `a` no terminal do servidor.

### Versão para computador (em desenvolvimento)

O mesmo app, na versão web, dentro de uma janela do Electron (`apps/desktop`).

```bash
npm run desktop       # gera a versão web e abre o app
npm run desktop:dev   # abre o app usando o servidor do Expo (rode `npm run web` antes, em outro terminal)
```

Canais em HEVC (H.265) tocam só o som no Linux: o app avisa e oferece abrir no **mpv** ou no **VLC** (instale um deles). A biblioteca de vídeos importados ainda não funciona.

### Gerar o APK

```bash
npm run lista-inicial   # atualiza a cópia da lista padrão que vai dentro do app
npm run build:apk       # build na nuvem do EAS (perfil preview, gera .apk)
```

Para o aviso de nova versão funcionar, cada Release precisa: tag `vX.Y.Z` igual à `version` do `app.json`, não ser rascunho nem pré-lançamento, e manter os nomes dos arquivos (`telinha-X.Y.Z.apk`, `Telinha-X.Y.Z-instalador.exe`).

### Verificações e testes

```bash
npm run typecheck       # TypeScript
npm run lint            # ESLint
npm run test:m3u        # leitor de listas M3U
npm run test:xmltv      # leitor do guia de programação
npm run test:qualidade  # resolução dos links e limite de qualidade
npm run test:atualizacao # aviso de nova versão (comparar versões e escolher o arquivo)
npm run test:backup     # backup e arquivos de canais (armazenamento simulado em memória)
npm run canais-demo     # testa de verdade os canais da lista padrão e sugere os da demo
```

## Como é feito

| Parte | Ferramenta |
| --- | --- |
| App | Expo SDK 58, React Native 0.88, React 19, TypeScript |
| Navegação | Expo Router (telas em `apps/mobile/src/app/`) |
| Estado | Zustand |
| Vídeo | expo-video |
| Listas longas | FlashList |
| Gestos | react-native-gesture-handler e Reanimated |
| Build | EAS Build |

### Pastas

O repositório é um monorepo com npm workspaces. Os comandos acima rodam da raiz.

```
apps/
  mobile/           app Expo (Android e versão web, que é a base do desktop)
    src/
      app/          telas (Expo Router): abas, player, listas, fontes, Jellyfin, Stremio
      components/   peças de interface (cartões, painéis, menus, player de vídeo)
      hooks/        lógica reaproveitada pelas telas
      store/        estado e gravação dos dados (Zustand)
      sources/      prévia de listas a partir de arquivos do aparelho
      backup.ts     exportar e restaurar backup
    scripts/        teste do backup (com armazenamento simulado)
  desktop/          janela Electron para Linux, Windows e macOS (carrega a versão web)
packages/
  core/             lógica sem interface, usada pelos apps (@telinha/core)
    src/
      sources/      listas M3U, guia XMLTV, Jellyfin, Stremio, legendas, teste de canais
      types.ts      tipos de dados (canal, lista, mídia…)
      tempo.ts      cálculos de horário
    scripts/        lista embutida, testes do M3U e XMLTV e escolha dos canais da demo
docs/               roteiro da demo e checklist de testes no celular
```

O `core` não importa nada de React Native nem de Expo. O que depende do aparelho
(nome, plataforma) o app informa ao iniciar, em `apps/mobile/src/configurarCore.ts`.

### Onde os dados ficam

Tudo fica só no celular, sem conta nem servidor do Telinha:

- **AsyncStorage:** listas, favoritos, histórico, fontes e preferências;
- **arquivos do app:** os canais de cada lista (um `.json` por lista) e os vídeos importados;
- **cofre do sistema** (Keystore/Keychain): o login dos servidores Jellyfin.

O backup de Ajustes leva tudo menos os vídeos e o login do Jellyfin.

## Documentação

- [Roteiro da demonstração](docs/DEMO.md)
- [Checklist de testes no celular](docs/TESTES.md)

## Fontes de dados

- Canais: [iptv-org](https://github.com/iptv-org/iptv), lista pública de canais gratuitos.
- Programação: [epgshare01](https://epgshare01.online).

## Licença

[MIT](LICENSE) © 2026 robertoqimin
