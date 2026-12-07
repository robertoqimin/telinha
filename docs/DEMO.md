# Roteiro da demo — Telinha

Cerca de 5 minutos, na ordem problema → uso → diferenciais. Ensaiar **2 vezes** do início ao fim, cronometrando.

## Antes de gerar o APK

Atualize a cópia da lista padrão que vai dentro do app. É com ela que a primeira abertura mostra os canais na hora, já sem os que estão fora do ar:

```bash
npm run lista-inicial
```

Leva uns 30 segundos. Faça o commit do `packages/core/src/sources/listaInicial.json` e só então rode `npm run build:apk`.

## Preparação (no dia, 1 hora antes)

1. No computador, rode o teste dos canais na mesma rede da apresentação, se der:

   ```bash
   npm run canais-demo
   ```

   O script baixa a lista padrão e, para cada canal, baixa a playlist **e um pedaço do vídeo**. No fim, mostra os canais no ar que têm "Agora passando". Ele leva cerca de 1 minuto e meio.
2. Confira se os canais escolhidos abaixo continuam no ar e troque algum que tenha caído.
3. No celular:
   - favorite 3 canais (SBT, TV Gazeta e Record News) para a Início já ter Favoritos;
   - assista uns segundos de 2 canais para aparecer o "Continue assistindo";
   - deixe um vídeo curto (MP4) na Biblioteca, assistido até a metade;
   - deixe **outro MP4** no celular, fora do app, para importar ao vivo;
   - **remova add-ons de conteúdo sem licença** (Ajustes → Add-ons do Stremio) e, se for mostrar o Jellyfin, deixe nele só vídeos seus ou filmes livres (*Big Buck Bunny*, *Sintel*, *Tears of Steel*), com um deles assistido até a metade;
   - deixe o `docs/qr-lista-portugal.png` aberto no notebook e copie o link da lista de Portugal, como plano B;
   - abra o leitor de QR uma vez antes, para o celular já ter dado permissão à câmera.
4. Celular carregado, brilho no máximo, modo "Não perturbe" ligado e roteador do celular pronto como plano B.

## Canais da demo

Testados em 27/11/2026, duas rodadas, todos abertos e oficiais:

| Canal | Por que | "Agora passando" |
| --- | --- | --- |
| **SBT Nacional** | Canal principal: abre rápido (~150 ms) e é conhecido | Sim |
| **TV Gazeta** | Segundo canal para deslizar | Sim |
| **Pluto TV Record News** | Categoria Notícias | Sim |
| **TV Senado** / **TV Justiça** | Públicos e estáveis, reserva se um dos acima cair | Sim |
| **Rede TV!** | Reserva | Sim |
| **Canal Futura** | Reserva sem guia (Educação) | Não |

Na hora de apresentar, evite canais de filmes e esportes pagos que aparecem na lista do iptv-org (Telecine, ESPN, AXN). O app se apresenta como "só fontes legais".

## Roteiro

**1. O problema (30 s)**
"Para ver TV aberta pela internet hoje você precisa de um app por emissora. E as listas IPTV gratuitas são assim…" Mostre a lista crua (o arquivo `br.m3u` aberto no navegador): mais de 800 linhas, muitos canais mortos e nenhum guia.

**2. Primeiro uso (1 min)**
- Abra o Telinha. A aba **Início** já mostra Continue assistindo, Favoritos e faixas por categoria, misturadas com as faixas do servidor.
- Na **busca do topo**, digite "justica": a TV Justiça aparece (sem precisar de acento), junto com o que houver no servidor.
- Toque em **SBT Nacional**: abre em tela cheia, com "Agora: …" no topo.
- Gire o celular: o vídeo ocupa a tela e a barra some sozinha.

**3. Navegação (1 min)**
- No player, **deslize para o lado**: troca de canal.
- **Deslize para cima**: a programação abre embaixo e o vídeo sobe, sem parar. **Deslize para baixo** para fechar.
- **Deslize para baixo** de novo: abre a lista de canais embaixo do vídeo; toque em outro canal para trocar.
- Feche e vá na aba **Canais**:
  - busque "gazeta";
  - limpe a busca e toque no chip **Notícias**;
  - **toque e segure** um canal: o celular vibra e abre o menu com status, programação e link; toque em **Favoritar** e aparece a ⭐.
- Ponto a destacar: o contador (cerca de 250 canais, de uns 390 na lista) mostra que os canais fora do ar **já foram escondidos**.

**4. Adicionar lista (1 min)**
- Aba **Canais** → **+** (ou Ajustes → Adicionar lista ou fonte → Lista de canais).
- Toque em **Ler QR code** e aponte para o [QR da lista de Portugal](qr-lista-portugal.png), aberto no notebook ou impresso. O link é preenchido e a **prévia** aparece sozinha ("72 canais, N categorias"). Dê o nome "Portugal".
- Plano B: cole `https://iptv-org.github.io/iptv/countries/pt.m3u` no campo do link e toque em Validar.
- Toque em **Adicionar**: os canais aparecem na aba Canais, com o chip da lista, e a verificação roda em segundo plano.
- Em Minhas listas, **deslize a lista para a esquerda** para mostrar o Excluir, mas não exclua.

**5. Biblioteca (1 min)**
- Aba **Biblioteca** → **+** → **Vídeo ou áudio do celular** → escolha o MP4: aparecem a miniatura e a duração.
- Abra o vídeo que já estava pela metade: aparece **"Continuando de 2:15"**.
- Ponto alto: ligue o **modo avião** e mostre que ele continua tocando. Use os botões de voltar e avançar 10 s.
- Desligue o modo avião.
- Se tiver servidor Jellyfin: toque no chip dele. Aparecem as faixas "Novos em…", e o **toque longo** num pôster mostra sinopse, duração e nota. Toque em **Continuar** no filme pela metade.

**6. Diferenciais (1 min)**
- **Indicador no ar:** os pontos verdes na aba Canais, e o "N de M no ar" em Ajustes → Minhas listas.
- **Agora passando:** linha verde nos canais com programação (SBT, Gazeta, Record News).
- **Link reserva**, preparado antes:
  1. Em Ajustes → Adicionar lista → **Canal avulso**, crie um canal com o nome `SBT Nacional` e o link `https://exemplo.invalid/sbt.m3u8`.
  2. O app detecta que o link está quebrado e esconde o canal. Toque em "Mostrar fora do ar" e abra o avulso.
  3. O player tenta, falha e troca sozinho: aparece **"Link reserva · Canais gratuitos do Brasil"** e o SBT toca.

- **Backup:** Ajustes → Backup → Exportar mostra o compartilhar com o arquivo `.json` (não é preciso salvar).

**7. Teste do avaliador (30 s)**
Mostre o QR code do Expo Go (`npm run dev`) ou o link do APK da última build para o avaliador instalar.

## Se algo der errado

| Problema | O que fazer |
| --- | --- |
| Canal não abre | Deslize para o próximo e diga "o link reserva/verificação existe exatamente para isso" |
| Internet caiu | Ative o roteador do celular. Enquanto isso, mostre a Biblioteca offline: o app avisa "Sem conexão. Mostrando os canais salvos." |
| Expo Go não conecta | Use o APK instalado (`npm run build:apk` antes do dia) |
| Tudo falhou | Passe o **vídeo gravado da demo** |

## Vídeo reserva

Grave a tela do celular passando pelos 7 passos, de preferência no APK e não no Expo Go. Use a gravação de tela do próprio Android ou iPhone e guarde o vídeo no notebook e no celular.
