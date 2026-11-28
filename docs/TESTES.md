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
- [ ] Favoritos aparecem; sem nenhum, a seção não aparece
- [ ] Puxar para baixo atualiza a lista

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
- [ ] Adicionar por URL (lista de Portugal): prévia → Adicionar → canais aparecem
- [ ] Ler QR code (`docs/qr-lista-portugal.png`): pede permissão da câmera, preenche o link e mostra a prévia
- [ ] QR code sem link (ex.: um texto qualquer): aviso na tela, câmera continua aberta
- [ ] Adicionar por arquivo `.m3u`
- [ ] URL inválida / que não é lista: mensagem de erro clara
- [ ] Renomear, ativar/desativar, atualizar, verificar
- [ ] Deslizar para a esquerda → Excluir → confirmação
- [ ] Excluir a lista padrão e "Restaurar lista padrão" em Ajustes

## Biblioteca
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
- [ ] Aparência → Claro / Escuro / Igual ao celular: todas as abas, Minhas listas, Adicionar lista e Renomear mudam na hora, sem texto sumindo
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
