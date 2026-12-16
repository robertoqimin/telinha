import Ionicons from '@expo/vector-icons/Ionicons';
import { reloadAppAsync } from 'expo';
import * as DocumentPicker from 'expo-document-picker';
import { lerTexto } from '../../arquivoLocal';
import { router } from 'expo-router';
import {
  Children,
  cloneElement,
  ComponentProps,
  ComponentRef,
  createContext,
  isValidElement,
  ReactElement,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Linking,
  NativeScrollEvent,
  Platform,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { ArquivoBackup, exportarBackup, lerBackup, restaurarBackup, resumir } from '../../backup';
import { avisar, perguntar } from '../../components/Dialogo';
import { useAtualizacao, useVersaoNova, VERSAO_ATUAL } from '../../store/atualizacao';
import { mostrarOpcoes } from '../../components/FolhaOpcoes';
import { PedirNome } from '../../components/PedirNome';
import { LIMITE_VERIFICACAO_AUTOMATICA, useCanais } from '../../hooks/useCanais';
import { mensagemDe } from '@telinha/core/sources/erro';
import { LISTA_PADRAO } from '@telinha/core/sources/listasPadrao';
import { formatarTamanho, useBiblioteca, useEspacoBiblioteca } from '../../store/biblioteca';
import { useContinuar } from '../../store/continuar';
import { FONTE_EPG, useEpg } from '../../store/epg';
import { useFontes } from '../../store/fontes';
import { useHistorico } from '../../store/historico';
import { usePlaylists } from '../../store/playlists';
import {
  QUALIDADE_DADOS_MOVEIS_PADRAO,
  QualidadeDadosMoveis,
  TamanhoLegenda,
  usePreferenciasPlayer,
} from '../../store/preferenciasPlayer';
import { useStatus } from '../../store/status';
import { tempoRelativo } from '@telinha/core/tempo';
import { CHAVE_NO_COMPUTADOR, cores, criarEstilos, PreferenciaTema, useTema, useTemaAtual } from '../../theme';
import { APARELHO, TOQUE, ICONE_APARELHO } from '../../textos';
import { adicionarListaOuFonte } from '../../adicionar';
import { temBarraSuperior } from '../../tamanhos';

/** Salva listas, favoritos, histórico, fontes e preferências num .json e abre o compartilhar. */
async function exportar() {
  try {
    await exportarBackup();
  } catch (e) {
    avisar('Não consegui exportar o backup', mensagemDe(e));
  }
}

/** Escolhe um arquivo de backup, mostra o que tem nele e pergunta se junta ou substitui. */
async function restaurar() {
  let backup: ArquivoBackup;
  try {
    const escolha = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
    if (escolha.canceled || !escolha.assets?.[0]) return;
    backup = lerBackup(await lerTexto(escolha.assets[0].uri));
  } catch (e) {
    avisar('Não consegui abrir o backup', mensagemDe(e));
    return;
  }
  const r = resumir(backup);
  const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  const conteudo = [
    plural(r.listas, 'lista', 'listas'),
    plural(r.canais, 'canal', 'canais'),
    plural(r.favoritos, 'favorito', 'favoritos'),
    r.servidores ? plural(r.servidores, 'servidor', 'servidores') : '',
    r.addons ? plural(r.addons, 'add-on', 'add-ons') : '',
  ]
    .filter(Boolean)
    .join(', ');
  const aplicar = async (modo: 'juntar' | 'substituir') => {
    try {
      await restaurarBackup(backup, modo);
      avisar(
        'Backup restaurado',
        `O app vai recarregar para mostrar os dados.${r.servidores ? ' Nos servidores Jellyfin, entre de novo com a senha.' : ''}`,
        () => reloadAppAsync('Backup restaurado').catch(() => {}),
      );
    } catch (e) {
      avisar('Não consegui restaurar o backup', mensagemDe(e));
    }
  };
  mostrarOpcoes(
    'Restaurar backup',
    [
      {
        texto: 'Juntar com o que já tenho',
        descricao: 'Soma listas, favoritos e fontes que faltam. O que já existe aqui fica como está.',
        icone: 'git-merge-outline',
        acao: () => aplicar('juntar'),
      },
      {
        texto: 'Substituir tudo',
        descricao: 'O app fica igual ao backup. Listas e favoritos que não estão nele somem.',
        icone: 'swap-horizontal-outline',
        perigo: true,
        acao: () =>
          perguntar({
            titulo: 'Substituir pelo backup?',
            mensagem: `Listas, favoritos, histórico e fontes deste ${APARELHO} serão trocados pelos do backup. Os vídeos do ${APARELHO} não mudam.`,
            confirmar: 'Substituir',
            perigo: true,
            acao: () => aplicar('substituir'),
          }),
      },
    ],
    `Feito em ${new Date(r.criadoEm).toLocaleDateString('pt-BR')}: ${conteudo}.`,
  );
}

/** O que dá para adicionar ao app: listas de TV e fontes da Biblioteca. */
const OPCOES_TEMA: { id: PreferenciaTema; rotulo: string; icone: typeof ICONE_APARELHO | 'sunny' | 'moon' }[] = [
  { id: 'sistema', rotulo: `Igual ao ${APARELHO}`, icone: ICONE_APARELHO },
  { id: 'claro', rotulo: 'Claro', icone: 'sunny' },
  { id: 'escuro', rotulo: 'Escuro', icone: 'moon' },
];

const TAMANHOS: { id: TamanhoLegenda; rotulo: string }[] = [
  { id: 'P', rotulo: 'Pequena' },
  { id: 'M', rotulo: 'Média' },
  { id: 'G', rotulo: 'Grande' },
];

const IDIOMAS: Record<string, string> = { pt: 'Português', en: 'Inglês', es: 'Espanhol', ja: 'Japonês', fr: 'Francês', it: 'Italiano', de: 'Alemão' };

function nomeDoIdioma(idioma?: string) {
  if (!idioma) return 'Sem preferência';
  if (idioma === 'desligada') return 'Desligada';
  return IDIOMAS[idioma] ?? idioma.toUpperCase();
}

const marcador = (marcado: boolean) => (marcado ? ('checkmark-circle' as const) : ('ellipse-outline' as const));

function escolherTema(atual: PreferenciaTema) {
  const descricoes: Record<PreferenciaTema, string> = {
    sistema: `Muda junto com o claro/escuro do ${APARELHO}.`,
    claro: 'Fundo claro, sempre.',
    escuro: 'Fundo escuro, sempre. O player é sempre escuro.',
  };
  mostrarOpcoes(
    'Tema',
    OPCOES_TEMA.map((o) => ({
      texto: o.rotulo,
      descricao: descricoes[o.id],
      icone: marcador(atual === o.id),
      acao: () => useTema.getState().definir(o.id),
    })),
  );
}

const QUALIDADES_DADOS_MOVEIS: { id: QualidadeDadosMoveis; rotulo: string; descricao: string }[] = [
  { id: 'sem-limite', rotulo: 'Sem limite', descricao: 'A melhor qualidade que houver. Gasta mais dados.' },
  { id: '720', rotulo: '720p', descricao: 'Boa imagem, gasto médio.' },
  { id: '480', rotulo: '480p', descricao: 'Economiza bastante e ainda fica bom no celular.' },
  { id: '360', rotulo: '360p', descricao: 'Gasta o mínimo. A imagem fica menos nítida.' },
];

/**
 * Só no celular: no computador o app não sabe se a internet é de dados móveis.
 * Vale para canais com várias qualidades, Jellyfin e a ordem dos links dos add-ons.
 */
function escolherQualidadeDadosMoveis(atual: QualidadeDadosMoveis) {
  mostrarOpcoes(
    'Qualidade nos dados móveis',
    QUALIDADES_DADOS_MOVEIS.map((q) => ({
      texto: q.rotulo,
      descricao: q.descricao,
      icone: marcador(atual === q.id),
      acao: () => usePreferenciasPlayer.getState().definir({ qualidadeDadosMoveis: q.id }),
    })),
    'No Wi-Fi os vídeos tocam na melhor qualidade. Só baixa onde existe versão menor: canais com várias qualidades e Jellyfin. Nos add-ons, os links mais leves vêm primeiro.',
  );
}

/** "Procurar atualizações": pergunta ao GitHub na hora e conta o resultado. */
async function procurarAtualizacao() {
  try {
    const nova = await useAtualizacao.getState().procurar();
    if (!nova) {
      avisar('Você está na versão mais nova', `O Telinha ${VERSAO_ATUAL} é a última versão publicada.`);
      return;
    }
    perguntar({
      titulo: `Nova versão ${nova.versao}`,
      mensagem: `Você está na ${VERSAO_ATUAL}. Dá para instalar por cima, sem perder listas e favoritos.`,
      confirmar: 'Baixar',
      acao: () => useAtualizacao.getState().baixar(),
    });
  } catch {
    avisar('Não consegui procurar', 'Confira a internet e tente de novo.');
  }
}

function escolherTamanhoLegenda(atual: TamanhoLegenda) {
  mostrarOpcoes(
    'Tamanho da legenda',
    TAMANHOS.map((t) => ({
      texto: t.rotulo,
      icone: marcador(atual === t.id),
      acao: () => usePreferenciasPlayer.getState().definir({ tamanhoLegenda: t.id }),
    })),
    'Também dá para mudar dentro do player, no botão de legendas.',
  );
}

/** Escolhe o idioma que o player liga sozinho ao abrir um vídeo (o player também lembra a última escolha). */
function escolherIdiomaLegenda(atual?: string) {
  const definir = (idiomaLegenda?: string) => usePreferenciasPlayer.getState().definir({ idiomaLegenda });
  const icone = marcador;
  mostrarOpcoes(
    'Idioma da legenda',
    [
      { texto: 'Sem preferência', descricao: 'O player não liga legenda sozinho.', icone: icone(!atual), acao: () => definir(undefined) },
      { texto: 'Desligada', descricao: 'Desliga a legenda que vier ligada no vídeo.', icone: icone(atual === 'desligada'), acao: () => definir('desligada') },
      ...Object.entries(IDIOMAS).map(([codigo, nome]) => ({
        texto: nome,
        descricao: `Liga sozinha a legenda em ${nome.toLowerCase()} quando o vídeo tiver.`,
        icone: icone(atual === codigo),
        acao: () => definir(codigo),
      })),
    ],
    'Trocar a legenda dentro do player também muda esta escolha.',
  );
}

const URL_IPTV_ORG = 'https://github.com/iptv-org/iptv';
// Domínio do guia (sem o caminho do arquivo .xml.gz).
const URL_EPG = FONTE_EPG.replace(/^(https?:\/\/[^/]+).*$/, '$1');

type Renomeando = { id: string; nome: string };

export default function Ajustes() {
  useTemaAtual();
  const playlists = usePlaylists((s) => s.playlists);
  const restaurarPadrao = usePlaylists((s) => s.restaurarPadrao);
  const canais = useCanais();
  const registros = useStatus((s) => s.registros);
  const verificando = useStatus((s) => s.verificando);
  const semInternet = useStatus((s) => s.semInternet);
  const feitos = useStatus((s) => s.feitos);
  const total = useStatus((s) => s.total);
  const mostrarForaDoAr = useStatus((s) => s.mostrarForaDoAr);
  const alternarMostrarForaDoAr = useStatus((s) => s.alternarMostrarForaDoAr);

  const epgAtivo = useEpg((s) => s.ativo);
  const alternarEpg = useEpg((s) => s.alternarAtivo);
  const epgCarregando = useEpg((s) => s.carregando);
  const epgErro = useEpg((s) => s.erro);
  const epgAtualizadoEm = useEpg((s) => s.atualizadoEm);
  const historico = useHistorico((s) => s.itens.length);
  const continuarRemotos = useContinuar((s) => s.itens.length);
  const preferenciaTema = useTema((s) => s.preferencia);
  const totalMidias = useBiblioteca((s) => s.midias.length);
  const espaco = useEspacoBiblioteca();
  const tamanhoLegenda = usePreferenciasPlayer((s) => s.tamanhoLegenda);
  const idiomaLegenda = usePreferenciasPlayer((s) => s.idiomaLegenda);
  const qualidadeDadosMoveis = usePreferenciasPlayer((s) => s.qualidadeDadosMoveis ?? QUALIDADE_DADOS_MOVEIS_PADRAO);
  const versaoNova = useVersaoNova();
  const procurandoVersao = useAtualizacao((s) => s.procurando);
  const consultaVersao = useAtualizacao((s) => s.ultimaConsulta);

  const servidores = useFontes((s) => s.servidores);
  const addons = useFontes((s) => s.addons);
  const [renomeando, setRenomeando] = useState<Renomeando | null>(null);

  function opcoesServidor(id: string) {
    const sv = useFontes.getState().servidores.find((x) => x.id === id);
    if (!sv) return;
    const sairDoServidor = () =>
      perguntar({
        titulo: 'Sair do servidor?',
        mensagem: `"${sv.nome}" some da Biblioteca. Os vídeos continuam no servidor.`,
        confirmar: 'Sair',
        perigo: true,
        acao: () => useFontes.getState().remover(id),
      });
    mostrarOpcoes(
      `${sv.nome} · ${sv.usuario}`,
      [
        {
          texto: 'Abrir na Biblioteca',
          icone: 'albums-outline',
          acao: () => {
            useFontes.getState().selecionar(id);
            router.navigate('/biblioteca');
          },
        },
        { texto: 'Renomear', icone: 'pencil-outline', acao: () => setRenomeando({ id, nome: sv.nome }) },
        { texto: 'Sair do servidor', icone: 'log-out-outline', acao: sairDoServidor, perigo: true },
      ],
      sv.url,
    );
  }

  /** Um toque limpa tudo (canais, vídeos, séries e filmes), depois de confirmar. */
  function limparContinuar() {
    perguntar({
      titulo: 'Limpar o Continuar assistindo?',
      mensagem: `Canais, vídeos, séries e filmes saem da lista na Início. Nada é apagado do app.${
        servidores.length ? ' O que estiver em andamento no Jellyfin volta, porque vem do próprio servidor.' : ''
      }`,
      confirmar: 'Limpar',
      perigo: true,
      acao: () => {
        useHistorico.getState().limpar();
        useContinuar.getState().limpar();
      },
    });
  }

  const noAr = canais.filter((c) => registros[c.id]?.s === 'no-ar').length;
  const temPadrao = playlists.some((p) => p.id === LISTA_PADRAO.id);
  const itensContinuar = historico + continuarRemotos;
  const detalheVerificacao = verificando
    ? `verificando ${feitos}/${total}`
    : semInternet
      ? 'sem internet'
      : `${noAr} de ${canais.length} no ar`;

  return (
    <Pagina>
      <Secao titulo="Listas e fontes">
        <Linha
          icone="tv"
          titulo="Listas de canais"
          detalhe={`${playlists.length} ${playlists.length === 1 ? 'lista' : 'listas'}`}
          onPress={() => router.push('/listas')}
        />
        {servidores.map((sv) => (
          <Linha key={sv.id} icone="server" titulo={sv.nome} detalhe="Jellyfin" onPress={() => opcoesServidor(sv.id)} />
        ))}
        {/* Os add-ons ficam todos juntos na tela de gerenciar (instalar, renomear, remover). */}
        {addons.length ? (
          <Linha
            icone="extension-puzzle"
            titulo="Add-ons do Stremio"
            detalhe={`${addons.length} ${addons.length === 1 ? 'add-on' : 'add-ons'}`}
            onPress={() => router.push('/fontes/addons')}
          />
        ) : null}
        <Linha icone="add-circle" titulo="Adicionar lista ou fonte" onPress={adicionarListaOuFonte} />
        {!temPadrao ? <Linha icone="refresh-circle" titulo="Restaurar lista padrão" onPress={restaurarPadrao} /> : null}
      </Secao>

      <Secao titulo="Aparência">
        <Linha
          icone={OPCOES_TEMA.find((o) => o.id === preferenciaTema)?.icone ?? ICONE_APARELHO}
          titulo="Tema"
          detalhe={OPCOES_TEMA.find((o) => o.id === preferenciaTema)?.rotulo}
          onPress={() => escolherTema(preferenciaTema)}
          opcoes={{
            atual: preferenciaTema,
            itens: OPCOES_TEMA.map((o) => ({ id: o.id, rotulo: o.id === 'sistema' ? 'Automático' : o.rotulo, icone: o.icone })),
            escolher: (id) => useTema.getState().definir(id as PreferenciaTema),
          }}
        />
      </Secao>

      <Secao titulo="Canais">
        <Linha
          icone="pulse"
          titulo="Verificar canais agora"
          detalhe={detalheVerificacao}
          // Durante a verificação, tocar de novo recomeçaria do zero.
          onPress={
            verificando
              ? undefined
              : canais.length > LIMITE_VERIFICACAO_AUTOMATICA
                ? () =>
                    perguntar({
                      titulo: `Verificar os ${canais.length} canais?`,
                      mensagem: 'Com muitos canais, isso leva alguns minutos e pode gastar dados móveis. Prefira estar no Wi-Fi.',
                      confirmar: 'Verificar',
                      acao: () => useStatus.getState().verificar(canais, { forcar: true }),
                    })
                : () => useStatus.getState().verificar(canais, { forcar: true })
          }
        />
        <Linha icone="eye-off" titulo="Mostrar canais fora do ar" chave={{ valor: mostrarForaDoAr, alternar: alternarMostrarForaDoAr }} />
      </Secao>

      <Secao titulo="Programação (Agora passando)" curto="Programação">
        <Linha icone="calendar" titulo="Mostrar programação" chave={{ valor: epgAtivo, alternar: alternarEpg }} />
        {epgAtivo ? (
          <Linha
            icone="refresh"
            titulo="Atualizar programação"
            detalhe={epgCarregando ? 'baixando…' : epgErro ? 'não baixou' : tempoRelativo(epgAtualizadoEm || undefined)}
            onPress={epgCarregando ? undefined : () => useEpg.getState().atualizar({ forcar: true })}
            aviso={epgErro && !epgCarregando ? `Confira a internet e ${TOQUE.toLowerCase()} para tentar de novo. O guia vem de um site gratuito que às vezes fica fora do ar.` : undefined}
          />
        ) : null}
      </Secao>

      <Secao titulo="Player">
        <Linha
          icone="text"
          titulo="Tamanho da legenda"
          detalhe={TAMANHOS.find((x) => x.id === tamanhoLegenda)?.rotulo}
          onPress={() => escolherTamanhoLegenda(tamanhoLegenda)}
          opcoes={{
            atual: tamanhoLegenda,
            itens: TAMANHOS.map((t) => ({ id: t.id, rotulo: t.rotulo })),
            escolher: (id) => usePreferenciasPlayer.getState().definir({ tamanhoLegenda: id as TamanhoLegenda }),
          }}
        />
        <Linha
          icone="language"
          titulo="Idioma da legenda"
          detalhe={nomeDoIdioma(idiomaLegenda)}
          onPress={() => escolherIdiomaLegenda(idiomaLegenda)}
        />
        {Platform.OS !== 'web' ? (
          <Linha
            icone="cellular"
            titulo="Qualidade nos dados móveis"
            detalhe={QUALIDADES_DADOS_MOVEIS.find((q) => q.id === qualidadeDadosMoveis)?.rotulo}
            onPress={() => escolherQualidadeDadosMoveis(qualidadeDadosMoveis)}
          />
        ) : null}
      </Secao>

      <Secao titulo={`Arquivos no ${APARELHO}`} curto="Arquivos">
        <Linha
          icone="folder"
          titulo="Vídeos e áudios importados"
          detalhe={`${totalMidias} ${totalMidias === 1 ? 'arquivo' : 'arquivos'} · ${formatarTamanho(espaco)}`}
        />
        <Linha
          icone="trash"
          titulo={`Apagar os arquivos do ${APARELHO}`}
          perigo
          onPress={
            totalMidias
              ? () =>
                  perguntar({
                    titulo: `Apagar os arquivos do ${APARELHO}?`,
                    mensagem: `Os ${totalMidias} vídeos e áudios importados (${formatarTamanho(espaco)}) serão apagados. Servidores e add-ons não mudam. Não dá para desfazer.`,
                    confirmar: 'Apagar',
                    perigo: true,
                    acao: () => useBiblioteca.getState().limpar(),
                  })
              : undefined
          }
        />
      </Secao>

      <Secao titulo="Histórico">
        <Linha
          icone="time"
          titulo="Continuar assistindo"
          detalhe={`${itensContinuar} ${itensContinuar === 1 ? 'item' : 'itens'}`}
          onPress={itensContinuar ? limparContinuar : undefined}
        />
      </Secao>

      <Secao titulo="Backup">
        <Linha icone="cloud-upload" titulo="Exportar backup" detalhe=".json" onPress={exportar} />
        <Linha icone="cloud-download" titulo="Restaurar backup" onPress={restaurar} />
      </Secao>

      <Secao titulo="Sobre">
        <Linha icone="information-circle" titulo="Telinha" detalhe={`versão ${VERSAO_ATUAL}`} />
        {versaoNova ? (
          <Linha
            icone="arrow-down-circle"
            titulo={`Atualização disponível: ${versaoNova.versao}`}
            detalhe="Baixar"
            onPress={() => useAtualizacao.getState().baixar()}
          />
        ) : null}
        <Linha
          icone="refresh-circle"
          titulo="Procurar atualizações"
          detalhe={procurandoVersao ? 'procurando…' : consultaVersao ? tempoRelativo(consultaVersao) : undefined}
          onPress={procurandoVersao ? undefined : procurarAtualizacao}
        />
        <Linha icone="globe" titulo="Lista de canais: iptv-org" detalhe="pública" onPress={() => Linking.openURL(URL_IPTV_ORG)} />
        <Linha icone="calendar" titulo="Programação: epgshare01" detalhe="gratuita" onPress={() => Linking.openURL(URL_EPG)} />
      </Secao>

      <PedirNome
        visivel={!!renomeando}
        titulo="Renomear servidor"
        valorInicial={renomeando?.nome ?? ''}
        onConfirmar={(nome) => renomeando && useFontes.getState().renomear(renomeando.id, nome)}
        onFechar={() => setRenomeando(null)}
      />
    </Pagina>
  );
}

// --- Página: no celular, uma lista que rola. No computador, uma coluna de largura limitada com um
// menu das seções ao lado, que leva até cada uma e marca a que está na tela. ---

type RefView = ComponentRef<typeof View>;
type Contexto = { largo: boolean; registrar: (titulo: string, curto: string, ref: RefView | null) => void };
const ContextoPagina = createContext<Contexto>({ largo: false, registrar: () => {} });

/** Espaço acima da seção quando o menu leva até ela (o título não fica colado no topo). */
const FOLGA_ROLAGEM = 24;
/** Margem de cima da página larga: as posições das seções contam a partir da coluna, abaixo dela. */
const TOPO_PAGINA = 28;

function Pagina({ children }: { children: ReactNode }) {
  useTemaAtual();
  const { width } = useWindowDimensions();
  const largo = temBarraSuperior(width);
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  const coluna = useRef<RefView>(null);
  const refs = useRef(new Map<string, { curto: string; ref: RefView }>());
  const [secoes, setSecoes] = useState<Record<string, { curto: string; y: number }>>({});
  const [atual, setAtual] = useState<string>();
  // Seção escolhida no menu: vale até a rolagem parar. Perto do fim a página não consegue levá-la
  // ao topo, e a regra "no fim, a última" marcaria outra.
  const escolhida = useRef<string | null>(null);
  const fimDaRolagem = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Mede onde cada seção está na coluna. No navegador o onLayout só avisa mudança de tamanho, não
  // de posição: quando uma seção de cima cresce (as fontes carregam), as de baixo mudam de lugar sem
  // avisar. Por isso a medida é refeita sempre que a coluna inteira muda de altura.
  const medir = useCallback(() => {
    const base = coluna.current;
    if (!base) return;
    for (const [titulo, { curto, ref }] of refs.current) {
      ref.measureLayout(base, (_x, y) =>
        setSecoes((s) => (s[titulo]?.y === y && s[titulo]?.curto === curto ? s : { ...s, [titulo]: { curto, y } })),
      );
    }
  }, []);
  const registrar = useCallback(
    (titulo: string, curto: string, ref: RefView | null) => {
      if (ref) refs.current.set(titulo, { curto, ref });
      else refs.current.delete(titulo);
    },
    [],
  );
  const contexto = useMemo(() => ({ largo, registrar }), [largo, registrar]);
  const ordem = Object.entries(secoes).sort((a, b) => a[1].y - b[1].y);

  if (!largo) {
    return (
      <ContextoPagina.Provider value={contexto}>
        <ScrollView contentContainerStyle={styles.container}>{children}</ScrollView>
      </ContextoPagina.Provider>
    );
  }

  function aoRolar(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (escolhida.current) {
      // A rolagem do menu acabou quando os eventos param; a próxima rolagem já é da pessoa.
      clearTimeout(fimDaRolagem.current);
      fimDaRolagem.current = setTimeout(() => (escolhida.current = null), 200);
      return;
    }
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    const topo = contentOffset.y - TOPO_PAGINA + FOLGA_ROLAGEM + 8;
    // No fim da página, a última seção pode não chegar ao topo: ela é a marcada.
    const noFim = contentOffset.y + layoutMeasurement.height >= contentSize.height - 4;
    const visivel = noFim ? ordem[ordem.length - 1] : [...ordem].reverse().find(([, s]) => s.y <= topo);
    setAtual(visivel?.[0]);
  }
  const marcada = atual ?? ordem[0]?.[0];

  const menu = (
    <View style={styles.menuLateral} accessibilityRole="navigation">
      <Text style={styles.tituloPagina} accessibilityRole="header">
        Ajustes
      </Text>
      {ordem.map(([titulo, s]) => {
        const ativo = titulo === marcada;
        return (
          <Pressable
            key={titulo}
            onPress={() => {
              setAtual(titulo);
              escolhida.current = titulo;
              rolagem.current?.scrollTo({ y: Math.max(0, s.y + TOPO_PAGINA - FOLGA_ROLAGEM), animated: true });
            }}
            style={({ hovered }: { hovered?: boolean }) => [
              styles.itemMenu,
              ativo ? styles.itemMenuAtivo : hovered && styles.itemMenuEmCima,
            ]}
            accessibilityRole="link"
            accessibilityState={{ selected: ativo }}
          >
            <Text style={[styles.itemMenuTexto, ativo && styles.itemMenuTextoAtivo]}>{s.curto}</Text>
          </Pressable>
        );
      })}
    </View>
  );
  const colunaDasSecoes = (
    <View ref={coluna} style={styles.conteudo} onLayout={medir}>
      {children}
    </View>
  );

  // No navegador a página inteira rola e o menu fica preso no topo (position: sticky). No tablet
  // não existe "sticky": o menu fica fora da rolagem e só a coluna das seções rola.
  if (Platform.OS !== 'web') {
    return (
      <ContextoPagina.Provider value={contexto}>
        <View style={[styles.colunas, { flex: 1, alignItems: 'stretch', paddingHorizontal: 32 }]}>
          {menu}
          <ScrollView
            ref={rolagem}
            onScroll={aoRolar}
            scrollEventThrottle={32}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingTop: TOPO_PAGINA, paddingBottom: 64 }}
          >
            {colunaDasSecoes}
          </ScrollView>
        </View>
      </ContextoPagina.Provider>
    );
  }

  return (
    <ContextoPagina.Provider value={contexto}>
      <ScrollView ref={rolagem} onScroll={aoRolar} scrollEventThrottle={32} contentContainerStyle={styles.paginaLarga}>
        <View style={styles.colunas}>
          {menu}
          {colunaDasSecoes}
        </View>
      </ScrollView>
    </ContextoPagina.Provider>
  );
}

function Secao({ titulo, curto = titulo, children }: { titulo: string; curto?: string; children: ReactNode }) {
  useTemaAtual();
  const { largo, registrar } = useContext(ContextoPagina);
  const guardar = useCallback((ref: RefView | null) => registrar(titulo, curto, ref), [registrar, titulo, curto]);
  // A última linha não leva a divisória de baixo (ela ficaria colada na borda do cartão).
  const linhas = Children.toArray(children).filter(isValidElement) as ReactElement<LinhaProps>[];
  return (
    <View ref={guardar} style={{ gap: largo ? 10 : 8 }}>
      <Text style={largo ? styles.secaoTituloLargo : styles.secaoTitulo} accessibilityRole="header">
        {titulo}
      </Text>
      <View style={styles.grupo}>{linhas.map((l, i) => (i === linhas.length - 1 ? cloneElement(l, { ultima: true }) : l))}</View>
    </View>
  );
}

type LinhaProps = {
  icone: ComponentProps<typeof Ionicons>['name'];
  titulo: string;
  detalhe?: string;
  onPress?: () => void;
  perigo?: boolean;
  /** Opção escolhida numa lista de opções: mostra ✓ e vira "rádio" no leitor de tela. */
  selecionado?: boolean;
  /** Liga/desliga: a linha toda alterna, e o leitor de tela lê o nome da opção. */
  chave?: { valor: boolean; alternar: () => void };
  /** Explicação em letra menor embaixo do título (ex.: o que fazer depois de um erro). */
  aviso?: string;
  /** No computador, as opções ficam na própria linha (botões lado a lado) em vez de abrir um menu. */
  opcoes?: {
    atual: string;
    itens: { id: string; rotulo: string; icone?: ComponentProps<typeof Ionicons>['name'] }[];
    escolher: (id: string) => void;
  };
  ultima?: boolean;
};

function Linha({ icone, titulo, detalhe, onPress, perigo, selecionado, chave, aviso, opcoes, ultima }: LinhaProps) {
  useTemaAtual();
  const { largo } = useContext(ContextoPagina);
  if (largo && opcoes) {
    return (
      <View style={[styles.linha, styles.linhaLarga, ultima && { borderBottomWidth: 0 }]}>
        <Ionicons name={icone} size={20} color={cores.destaque} />
        <Text style={[styles.linhaTitulo, { flex: 1 }]}>{titulo}</Text>
        <View style={styles.segmentos} role="radiogroup" aria-label={titulo}>
          {opcoes.itens.map((o) => {
            const marcado = o.id === opcoes.atual;
            return (
              <Pressable
                key={o.id}
                onPress={() => opcoes.escolher(o.id)}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.segmento,
                  marcado ? styles.segmentoMarcado : hovered && styles.segmentoEmCima,
                ]}
                role="radio"
                aria-checked={marcado}
                aria-label={o.rotulo}
              >
                {o.icone ? <Ionicons name={o.icone} size={15} color={marcado ? '#fff' : cores.textoSecundario} /> : null}
                <Text style={[styles.segmentoTexto, marcado && styles.segmentoTextoMarcado]}>{o.rotulo}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }
  const acao = chave ? chave.alternar : onPress;
  let direita: ReactNode = null;
  if (chave) {
    direita = (
      <Switch
        value={chave.valor}
        onValueChange={chave.alternar}
        trackColor={{ true: cores.destaque, false: cores.borda }}
        {...CHAVE_NO_COMPUTADOR}
        // A linha inteira já é o interruptor para o leitor de tela.
        accessible={false}
        importantForAccessibility="no"
      />
    );
  } else if (selecionado !== undefined) {
    direita = selecionado ? <Ionicons name="checkmark" size={20} color={cores.destaque} /> : null;
  } else if (onPress) {
    direita = <Ionicons name="chevron-forward" size={18} color={cores.textoSecundario} />;
  }
  return (
    <Pressable
      onPress={acao}
      disabled={!acao}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.linha,
        largo && styles.linhaLarga,
        ultima && { borderBottomWidth: 0 },
        hovered && acao && styles.linhaEmCima,
        pressed && { opacity: 0.6 },
      ]}
      accessibilityRole={chave ? 'switch' : selecionado !== undefined ? 'radio' : acao ? 'button' : 'text'}
      accessibilityState={chave ? { checked: chave.valor } : selecionado !== undefined ? { checked: selecionado } : { disabled: !acao }}
      accessibilityLabel={[titulo, detalhe, aviso].filter(Boolean).join(', ')}
    >
      <Ionicons name={icone} size={20} color={perigo ? cores.erro : cores.destaque} />
      <View style={{ flex: 1, paddingVertical: aviso ? 10 : 0 }}>
        <Text style={[styles.linhaTitulo, perigo && { color: cores.erro }, perigo && !acao && { opacity: 0.5 }]}>{titulo}</Text>
        {aviso ? <Text style={styles.aviso}>{aviso}</Text> : null}
      </View>
      {detalhe ? <Text style={styles.detalhe}>{detalhe}</Text> : null}
      {direita}
    </Pressable>
  );
}

const styles = criarEstilos((cores) => ({
  container: { padding: 16, gap: 24 },
  secaoTitulo: { color: cores.textoSecundario, fontSize: 13, fontWeight: '600', textTransform: 'uppercase', marginLeft: 4 },
  // Computador: menu das seções à esquerda (fica parado ao rolar) e a coluna das seções.
  paginaLarga: { paddingHorizontal: 32, paddingTop: TOPO_PAGINA, paddingBottom: 64 },
  colunas: { flexDirection: 'row', alignItems: 'flex-start', gap: 40, width: '100%', maxWidth: 1080, alignSelf: 'center' },
  menuLateral: {
    width: 200,
    gap: 2,
    ...(Platform.OS === 'web' ? { position: 'sticky', top: TOPO_PAGINA } : { paddingTop: TOPO_PAGINA }),
  } as object,
  tituloPagina: { color: cores.texto, fontSize: 26, fontWeight: '800', letterSpacing: -0.4, marginBottom: 14, marginLeft: 12 },
  itemMenu: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  itemMenuAtivo: { backgroundColor: cores.superficie },
  itemMenuEmCima: { backgroundColor: cores.superficie, opacity: 0.7 },
  itemMenuTexto: { color: cores.textoSecundario, fontSize: 14, fontWeight: '600' },
  itemMenuTextoAtivo: { color: cores.texto },
  conteudo: { flex: 1, minWidth: 0, maxWidth: 760, gap: 32 },
  secaoTituloLargo: { color: cores.texto, fontSize: 17, fontWeight: '700', marginLeft: 2 },
  linhaLarga: { minHeight: 56, paddingHorizontal: 18, gap: 14 },
  linhaEmCima: { backgroundColor: cores.fundo },
  segmentos: { flexDirection: 'row', padding: 3, gap: 2, borderRadius: 10, backgroundColor: cores.fundo },
  segmento: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  segmentoMarcado: { backgroundColor: cores.destaque },
  segmentoEmCima: { backgroundColor: cores.superficie },
  segmentoTexto: { color: cores.textoSecundario, fontSize: 13, fontWeight: '600' },
  segmentoTextoMarcado: { color: '#fff' },
  grupo: {
    borderRadius: 14,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
    overflow: 'hidden',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: cores.borda,
  },
  linhaTitulo: { color: cores.texto, fontSize: 16 },
  aviso: { color: cores.textoSecundario, fontSize: 12, marginTop: 3 },
  detalhe: { color: cores.textoSecundario, fontSize: 14 },
}));
