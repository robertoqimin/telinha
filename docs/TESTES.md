# Checklist de testes em celular real

Faça em **1 Android e 1 iPhone** e marque o que passou. Anote modelo e versão do sistema. Quando algo falhar, anote o passo e o que apareceu na tela.

| | Android | iPhone |
| --- | --- | --- |
| Modelo / sistema | | |
| Expo Go ou APK | | |

## Abertura e Início
- [ ] Primeira abertura (sem dados): os carrosséis aparecem direto, sem esqueleto, e sem canais que somem em seguida
- [ ] Primeira abertura: o logo fica até os canais aparecerem (no máximo ~3 s); se demorar mais, aparece "Carregando seus canais…" e a mensagem muda com o tempo
- [ ] Logo depois, a faixa "Conferindo quais canais estão no ar · N de M" com barra aparece na Início e em Canais e some ao terminar; depois aparece "Baixando a programação…"
- [ ] Primeira abertura em modo avião: os canais aparecem mesmo assim, com o aviso "Sem conexão…"
- [ ] "Continue assistindo" mostra canais e vídeos, do mais recente para o mais antigo
- [ ] Série ou filme começado no Jellyfin em outro aparelho (TV, navegador) aparece no "Continue assistindo" da Início; tocar continua de onde parou
- [ ] Vídeo do celular pela metade aparece mesmo depois de assistir vários canais
- [ ] Favoritos aparecem; sem nenhum, a seção não aparece
- [ ] Puxar para baixo atualiza a lista
- [ ] Busca da Início: uma grade só com canais, vídeos do celular, Jellyfin e Stremio misturados, os mais parecidos primeiro ("justica" acha a TV Justiça); o X limpa e volta às faixas
- [ ] Com servidor Jellyfin ou add-on do Stremio: as faixas da Início misturam categorias de canais com "Novos em …" do servidor e catálogos do add-on (com o nome da fonte em cima); "Ver tudo" abre a biblioteca ou o catálogo

## Canais
- [ ] Busca sem acento ("justica" acha "TV Justiça")
- [ ] Chips de categoria e de lista filtram certo
- [ ] Pontos verdes aparecem; "Mostrar N fora do ar" mostra e esconde
- [ ] Toque longo abre o menu do canal (vibra): status, "Agora" com barra, programação do dia (com "Amanhã" depois da meia-noite), lista e link
- [ ] Canal sem guia: aparece "Este canal não tem programação no guia."
- [ ] No menu: Assistir abre o player; Favoritar põe a ⭐; Compartilhar link abre o compartilhamento do celular
- [ ] Durante "verificando N/M", rolar a lista e trocar de aba continua rápido
- [ ] "Agora: …" aparece no SBT, na Gazeta e na Record News
- [ ] Rolar rápido até o fim da lista sem travar
- [ ] Em "Todos", a lista vem separada por categoria e o nome da categoria fica preso no topo ao rolar; com busca ou chip escolhido, volta a ser uma lista só
- [ ] Canais com guia: barra fina de progresso do programa e "Depois, HH:MM" quando cabe (celular deitado)

## Player de canais
- [ ] Abre em tela cheia e toca em até ~5 s
- [ ] Canal ao vivo: selo vermelho **AO VIVO** embaixo, sem barra de reprodução
- [ ] Controles somem após ~3,5 s tocando; um toque mostra, outro toque esconde
- [ ] Pausar: selo AO VIVO fica cinza e os controles ficam na tela; continuar depois de 10 s volta para o momento atual
- [ ] ⏮ / ⏭ e deslizar ← / → no vídeo trocam de canal
- [ ] Deslizar ↑ no vídeo: abre as informações e a programação embaixo (deitado: à direita) e o vídeo sobe para o espaço que sobra
- [ ] Deslizar ↓ no vídeo: abre a lista de canais embaixo (deitado: à direita) e o vídeo fica em cima; tocar num canal troca
- [ ] Com um painel aberto: deslizar no sentido contrário, tocar no vídeo ou no X fecha; deslizar ← / → troca de canal e o painel continua aberto
- [ ] Botão de som liga e desliga o áudio
- [ ] Botão de tela cheia deita o vídeo; o mesmo botão volta para retrato
- [ ] Rotação automática ligada: depois do botão de tela cheia, deitar o celular e voltar a pôr em pé: o vídeo volta a girar sozinho
- [ ] Rotação automática desligada: o app e o vídeo não giram sozinhos; o botão de tela cheia continua funcionando
- [ ] Nunca fica de cabeça para baixo
- [ ] Girar o celular: paisagem ocupa a tela
- [ ] Usar o botão de tela cheia, fechar o player e girar o celular: as abas voltam a girar
- [ ] ⭐ no player favorita
- [ ] Toque longo no vídeo ou o ícone de calendário também abrem as informações, sem parar o vídeo
- [ ] Canal quebrado: "Canal indisponível" + Tentar de novo / Próximo canal
- [ ] Link reserva com canal avulso de mesmo nome e link quebrado (ver DEMO.md)

## Listas
- [ ] Depois de atualizar o app, as listas que já existiam continuam aparecendo (os canais passam do armazenamento antigo para arquivos sozinhos)
- [ ] Lista grande (5 mil+ canais): adiciona, fecha e abre o app de novo, e os canais continuam lá
- [ ] Lista grande: a verificação automática conta no máximo 1000 canais; "Verificar canais agora" pede confirmação antes de testar todos
- [ ] Adicionar por URL (lista de Portugal): prévia → Adicionar → canais aparecem
- [ ] Ler QR code (`docs/qr-lista-portugal.png`): pede permissão da câmera, preenche o link e mostra a prévia
- [ ] QR code sem link (ex.: um texto qualquer): aviso na tela, câmera continua aberta
- [ ] Adicionar por arquivo `.m3u`
- [ ] URL inválida / que não é lista: mensagem de erro clara
- [ ] Renomear, ativar/desativar, atualizar, verificar
- [ ] Deslizar para a esquerda → Excluir → confirmação
- [ ] Excluir a lista padrão e "Restaurar lista padrão" em Ajustes

## Biblioteca
- [ ] Ajustes → Add-ons do Stremio: lista dos instalados; tocar abre Abrir na Biblioteca / Renomear / Remover; + abre "Adicionar add-on"
- [ ] "Adicionar add-on" (pelo + da Biblioteca ou de Ajustes): instalar pelo link ou QR code fecha a tela e volta
- [ ] Servidor Jellyfin: a busca no topo procura no servidor todo e mostra uma grade de pôsteres
- [ ] Pôsteres do Stremio nas faixas têm todos o mesmo tamanho
- [ ] Toque longo num filme, série ou episódio do Jellyfin: painel com capa, ano, duração, nota, gêneros, sinopse e progresso; Assistir/Continuar e Detalhes funcionam
- [ ] Toque longo num item de add-on do Stremio: painel com as informações do catálogo e Abrir/Ver episódios
- [ ] Toque longo num cartão de "Continuar assistindo": painel com Continuar (e Remover quando o item é do app)
- [ ] Importar 1 MP4: miniatura + duração
- [ ] Importar vários de uma vez (MP4 + MP3)
- [ ] MKV: toca no Android; no iPhone é recusado com "Esse formato não é suportado neste celular."
- [ ] Abrir, assistir 1 min, fechar e reabrir: continua do ponto certo
- [ ] Voltar/avançar 10 s, play/pause, tocar na barra para pular
- [ ] Assistir até o fim: na próxima vez começa do zero
- [ ] **Modo avião: o vídeo toca**
- [ ] Renomear e excluir com toque longo
- [ ] Ajustes mostra o espaço usado; "Apagar toda a biblioteca" funciona

## Rotação
- [ ] Início, Canais, Biblioteca e Ajustes giram com o celular; nada fica cortado ou esticado
- [ ] Canais deitado: os chips de categoria ficam numa faixa baixa e a lista aparece embaixo
- [ ] Biblioteca deitada: mostra mais colunas
- [ ] Menu do canal, Renomear e leitor de QR funcionam deitados

## Sem internet
- [ ] Abrir o app em modo avião: canais do cache aparecem com o aviso "Sem conexão…"
- [ ] Em Canais aparece "sem internet, verificação pausada" e **os canais não somem**
- [ ] Voltar a internet e reabrir o app: a verificação continua

## Ajustes
- [ ] "Mostrar canais fora do ar" continua ligado depois de fechar e abrir o app
- [ ] Com o leitor de tela, as chaves leem o nome ("Mostrar programação, interruptor, ligado"); tocar no texto também liga/desliga
- [ ] "Verificar canais agora" fica desativado enquanto verifica; sem internet mostra "sem internet"
- [ ] Histórico → Continue assistindo: um toque pergunta e limpa tudo
- [ ] Confirmações (limpar, apagar, sair do servidor, remover add-on, excluir lista) aparecem no visual do app, claras ou escuras conforme o tema
- [ ] Player: tamanho da legenda (P/M/G) muda no player; "Idioma da legenda" abre a lista (Sem preferência, Desligada, Português, Inglês…) com a escolha atual marcada
- [ ] Sobre: abre os sites do iptv-org e do epgshare01
- [ ] Backup → Exportar: abre o compartilhar com telinha-backup-AAAA-MM-DD.json (salvar no Drive/Arquivos)
- [ ] Backup → Restaurar com esse arquivo: mostra o resumo (listas, canais, favoritos…); "Juntar" soma o que falta; "Substituir tudo" pede confirmação; o app recarrega com os dados
- [ ] Restaurar um arquivo qualquer (não backup): aviso "Esse arquivo não é um backup do Telinha" e nada muda
- [ ] Servidor Jellyfin restaurado em outro celular pede a senha de novo
- [ ] Depois de atualizar, o servidor Jellyfin continua logado (o token passa para o cofre do sistema sozinho)
- [ ] Login do Jellyfin com endereço http:// mostra o aviso amarelo de conexão sem criptografia; com https:// não mostra
- [ ] Sem nenhuma lista de canais mas com servidor ou add-on: a Início mostra a busca, o Continue assistindo e as faixas das fontes
- [ ] "Ver tudo" de uma categoria, trocar o chip em Canais, voltar e tocar no mesmo "Ver tudo": a categoria é aplicada de novo
- [ ] APK: a tela de abertura é clara no tema claro do celular e escura no escuro
- [ ] "Listas e fontes": Listas de canais, cada servidor Jellyfin (tocar abre Abrir na Biblioteca / Renomear / Sair) e Add-ons do Stremio
- [ ] "Adicionar lista ou fonte" oferece lista de canais, servidor Jellyfin e add-on do Stremio
- [ ] Aparência → Tema abre a lista (Igual ao celular / Claro / Escuro) com a escolha marcada; todas as abas, Minhas listas, Adicionar lista e Renomear mudam na hora, sem texto sumindo
- [ ] "Igual ao celular": trocar o tema do sistema com o app aberto muda o app
- [ ] Fechar e abrir o app: o tema escolhido continua
- [ ] Player e leitor de QR continuam escuros no tema claro
- [ ] Desligar "Mostrar programação": o "Agora:" some
- [ ] Limpar "Continue assistindo"
- [ ] Versão aparece no rodapé

## Bugs encontrados

| # | Celular | Passo | O que aconteceu | Corrigido? |
| --- | --- | --- | --- | --- |
| 1 | | | | |

## Biblioteca: servidor Jellyfin
Para testar sem servidor próprio, use o demo público: endereço `demo.jellyfin.org/stable`, usuário `demo`, senha em branco.
- [ ] Biblioteca → **+** → "Servidor Jellyfin" (ou o chip "Adicionar servidor") abre a tela de login
- [ ] Senha errada mostra "Usuário ou senha incorretos"; endereço que não é Jellyfin mostra o aviso certo
- [ ] Colar o link do navegador (`…/web/#/home`) também funciona
- [ ] Depois de entrar, o chip do servidor aparece selecionado, com "Continuar assistindo" e uma faixa por biblioteca
- [ ] "Ver tudo" abre a grade com busca; rolar até o fim carrega mais
- [ ] Série: botão do próximo episódio, chips de temporada, lista de episódios com barra de progresso
- [ ] Filme e episódio tocam; sair no meio e voltar mostra "Continuar de mm:ss" e retoma no ponto
- [ ] No fim de um episódio aparece "Próximo: T1E2" e ele abre o seguinte
- [ ] Um MKV no iPhone toca (o servidor converte para HLS)
- [ ] Toque longo no chip do servidor: Renomear e Sair do servidor
- [ ] Chip "No celular" continua mostrando os arquivos importados, como antes

## Biblioteca: add-ons do Stremio
Para testar o fluxo completo, instale o Cinemeta (catálogo e detalhes, sem vídeos): `https://v3-cinemeta.strem.io/manifest.json`. Links de vídeo dependem de um add-on de links; só tocam os que entregam um link direto (MP4/HLS).
- [ ] Biblioteca → **+** → "Add-on do Stremio": colar o link e Instalar; o QR code também funciona
- [ ] Link errado mostra "Não achei um add-on nesse link"; add-on que pede configuração avisa
- [ ] O add-on aparece como chip, com uma faixa por catálogo e "Ver tudo"
- [ ] "Ver tudo": gêneros em chips e mais itens ao rolar até o fim
- [ ] Busca no topo do add-on mostra resultados por catálogo
- [ ] Série: chips de temporada (Especiais no fim), toque no episódio abre a lista de links
- [ ] Filme: links aparecem direto na tela do filme
- [ ] Link direto toca; torrent aparece apagado e avisa que não toca; YouTube abre o app do YouTube
- [ ] Sair no meio e voltar retoma no ponto; aparece em "Continuar assistindo" do add-on
- [ ] Add-on só de links (sem catálogo) não vira chip, mas os links dele aparecem nos itens de outros add-ons
- [ ] Toque longo no chip do add-on: Renomear, Gerenciar add-ons, Remover

## Player da Biblioteca (arquivos, Jellyfin e add-ons)
- [ ] Controles com degradê; pausado ou carregando, eles ficam na tela; tocando, somem em ~3,5 s
- [ ] Botão de som liga e desliga o áudio; botão de tela cheia deita e volta para retrato
- [ ] Trocar de episódio deitado continua deitado
- [ ] Deslizar ↑ (ou toque longo, ou ⓘ) abre as informações; deslizar ↓ (ou o botão de lista) abre a lista de episódios/arquivos; tocar num item troca
- [ ] ← → trocam de episódio/arquivo; sem lista (filme), pulam 10 s
- [ ] ⏮ ⏭ aparecem com lista e ficam apagados no primeiro/último
- [ ] Add-on: no fim do episódio, "Próximo" abre direto o link equivalente; sem equivalente, abre a lista de links
- [ ] Vídeo com erro e com lista mostra "Próximo: …"

## Legendas
- [ ] Botão de legenda (balão) abre o painel: Desligadas, legendas do vídeo, disponíveis, abrir arquivo
- [ ] MKV com legenda embutida: aparece em "No vídeo" e liga
- [ ] Jellyfin com legenda .srt: aparece em "Disponíveis" com o idioma e liga
- [ ] Add-on de legendas instalado: legendas aparecem com o nome do add-on
- [ ] Abrir um .srt do celular (inclusive salvo em Latin-1, com acentos certos)
- [ ] Vídeo do celular: a legenda aberta volta sozinha na próxima vez
- [ ] Tamanho Pequena/Média/Grande e sincronia ±0,5 s mudam na hora
- [ ] Escolher português num vídeo liga português sozinho no próximo; "Desligadas" também é lembrado
- [ ] A legenda sobe quando os controles aparecem e desce quando somem

## Continuar assistindo com séries
- [ ] Assistir um pedaço de um episódio (Jellyfin ou add-on): na Início, "Continue assistindo" mostra a **série** (capa larga da série, selo "T1E3", "faltam N min"), junto com canais e vídeos do celular, do mais recente para o mais antigo
- [ ] Assistir outro episódio da mesma série: continua um cartão só, agora com o episódio novo
- [ ] Tocar no cartão: Jellyfin toca direto do ponto; add-on acha o mesmo link e toca (sem link igual, abre a lista de links do episódio)
- [ ] Terminar um episódio: o cartão passa para o próximo episódio; terminar o último ou um filme: o cartão some
- [ ] Toque e segure o cartão na Início: "Remover de Continuar assistindo"
- [ ] Na Biblioteca, a faixa "Continuar assistindo" do servidor e do add-on mostra a capa da série (em pé), uma vez por série
- [ ] Remover o servidor ou o add-on tira as séries dele da Início
- [ ] Sem nenhum canal carregado, a Início ainda mostra as séries em andamento
