import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Children, cloneElement, ComponentProps, isValidElement, ReactElement, ReactNode, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { mostrarOpcoes } from '../../components/FolhaOpcoes';
import { PedirNome } from '../../components/PedirNome';
import { useCanais } from '../../hooks/useCanais';
import { LISTA_PADRAO } from '../../sources/listasPadrao';
import { nomeDoAddon } from '../../sources/stremio';
import { formatarTamanho, useBiblioteca, useEspacoBiblioteca } from '../../store/biblioteca';
import { useContinuar } from '../../store/continuar';
import { FONTE_EPG, useEpg } from '../../store/epg';
import { useFontes } from '../../store/fontes';
import { useHistorico } from '../../store/historico';
import { usePlaylists } from '../../store/playlists';
import { TamanhoLegenda, usePreferenciasPlayer } from '../../store/preferenciasPlayer';
import { useStatus } from '../../store/status';
import { tempoRelativo } from '../../tempo';
import { cores, criarEstilos, PreferenciaTema, useTema, useTemaAtual } from '../../theme';

/** O que dá para adicionar ao app: listas de TV e fontes da Biblioteca. */
function escolherOQueAdicionar() {
  mostrarOpcoes('Adicionar', [
    {
      texto: 'Lista de canais',
      descricao: 'Lista IPTV por link, arquivo .m3u ou QR code.',
      icone: 'tv-outline',
      acao: () => router.push('/listas/adicionar'),
    },
    {
      texto: 'Servidor Jellyfin',
      descricao: 'Suas séries e filmes no servidor de casa.',
      icone: 'server-outline',
      acao: () => router.push('/fontes/adicionar'),
    },
    {
      texto: 'Add-on do Stremio',
      descricao: 'Catálogos e links de um add-on, pelo endereço.',
      icone: 'extension-puzzle-outline',
      acao: () => router.push('/fontes/addon'),
    },
  ]);
}

const OPCOES_TEMA: { id: PreferenciaTema; rotulo: string; icone: 'phone-portrait' | 'sunny' | 'moon' }[] = [
  { id: 'sistema', rotulo: 'Igual ao celular', icone: 'phone-portrait' },
  { id: 'claro', rotulo: 'Claro', icone: 'sunny' },
  { id: 'escuro', rotulo: 'Escuro', icone: 'moon' },
];

const TAMANHOS: { id: TamanhoLegenda; rotulo: string }[] = [
  { id: 'P', rotulo: 'Pequena' },
  { id: 'M', rotulo: 'Média' },
  { id: 'G', rotulo: 'Grande' },
];

const IDIOMAS: Record<string, string> = { pt: 'Português', en: 'Inglês', es: 'Espanhol', fr: 'Francês', it: 'Italiano', ja: 'Japonês', de: 'Alemão' };

function nomeDoIdioma(idioma?: string) {
  if (!idioma) return 'Automática';
  if (idioma === 'desligada') return 'Desligada';
  return IDIOMAS[idioma] ?? idioma.toUpperCase();
}

const URL_IPTV_ORG = 'https://github.com/iptv-org/iptv';
// Domínio do guia (sem o caminho do arquivo .xml.gz).
const URL_EPG = FONTE_EPG.replace(/^(https?:\/\/[^/]+).*$/, '$1');

type Renomeando = { tipo: 'servidor' | 'addon'; id: string; nome: string };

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

  const servidores = useFontes((s) => s.servidores);
  const addons = useFontes((s) => s.addons);
  const [renomeando, setRenomeando] = useState<Renomeando | null>(null);

  function opcoesServidor(id: string) {
    const sv = useFontes.getState().servidores.find((x) => x.id === id);
    if (!sv) return;
    const sairDoServidor = () =>
      Alert.alert('Sair do servidor?', `"${sv.nome}" some da Biblioteca. Os vídeos continuam no servidor.`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Sair', style: 'destructive', onPress: () => useFontes.getState().remover(id) },
      ]);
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
        { texto: 'Renomear', icone: 'pencil-outline', acao: () => setRenomeando({ tipo: 'servidor', id, nome: sv.nome }) },
        { texto: 'Sair do servidor', icone: 'log-out-outline', acao: sairDoServidor, perigo: true },
      ],
      sv.url,
    );
  }

  function opcoesAddon(id: string) {
    const a = useFontes.getState().addons.find((x) => x.id === id);
    if (!a) return;
    const nome = nomeDoAddon(a);
    const remover = () =>
      Alert.alert('Remover add-on?', `"${nome}" sai da Biblioteca.`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Remover', style: 'destructive', onPress: () => useFontes.getState().removerAddon(id) },
      ]);
    const temCatalogo = !!a.manifesto.catalogs?.length;
    mostrarOpcoes(
      nome,
      [
        ...(temCatalogo
          ? [
              {
                texto: 'Abrir na Biblioteca',
                icone: 'albums-outline' as const,
                acao: () => {
                  useFontes.getState().selecionar(id);
                  router.navigate('/biblioteca');
                },
              },
            ]
          : []),
        { texto: 'Renomear', icone: 'pencil-outline', acao: () => setRenomeando({ tipo: 'addon', id, nome }) },
        { texto: 'Remover add-on', icone: 'trash-outline', acao: remover, perigo: true },
      ],
      a.url,
    );
  }

  function limparContinuar() {
    const temServidor = servidores.length > 0;
    Alert.alert(
      'Limpar "Continue assistindo"?',
      `Canais, vídeos do celular, séries e filmes saem da lista na Início.${
        temServidor ? ' O que estiver em andamento no Jellyfin volta a aparecer, porque vem do próprio servidor.' : ''
      }`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Limpar',
          style: 'destructive',
          onPress: () => {
            useHistorico.getState().limpar();
            useContinuar.getState().limpar();
          },
        },
      ],
    );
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
    <ScrollView contentContainerStyle={styles.container}>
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
        {addons.map((a) => (
          <Linha key={a.id} icone="extension-puzzle" titulo={nomeDoAddon(a)} detalhe="Stremio" onPress={() => opcoesAddon(a.id)} />
        ))}
        <Linha icone="add-circle" titulo="Adicionar lista ou fonte" onPress={escolherOQueAdicionar} />
        {addons.length ? <Linha icone="settings" titulo="Gerenciar add-ons do Stremio" onPress={() => router.push('/fontes/addon')} /> : null}
        {!temPadrao ? <Linha icone="refresh-circle" titulo="Restaurar lista padrão" onPress={restaurarPadrao} /> : null}
      </Secao>

      <Secao titulo="Aparência">
        {OPCOES_TEMA.map((o) => (
          <Linha
            key={o.id}
            icone={o.icone}
            titulo={o.rotulo}
            onPress={() => useTema.getState().definir(o.id)}
            selecionado={preferenciaTema === o.id}
          />
        ))}
      </Secao>

      <Secao titulo="Canais">
        <Linha
          icone="pulse"
          titulo="Verificar canais agora"
          detalhe={detalheVerificacao}
          // Durante a verificação, tocar de novo recomeçaria do zero.
          onPress={verificando ? undefined : () => useStatus.getState().verificar(canais, { forcar: true })}
        />
        <Linha icone="eye-off" titulo="Mostrar canais fora do ar" chave={{ valor: mostrarForaDoAr, alternar: alternarMostrarForaDoAr }} />
      </Secao>

      <Secao titulo="Programação (Agora passando)">
        <Linha icone="calendar" titulo="Mostrar programação" chave={{ valor: epgAtivo, alternar: alternarEpg }} />
        {epgAtivo ? (
          <Linha
            icone="refresh"
            titulo="Atualizar programação"
            detalhe={epgCarregando ? 'baixando…' : epgErro ? 'não baixou' : tempoRelativo(epgAtualizadoEm || undefined)}
            onPress={epgCarregando ? undefined : () => useEpg.getState().atualizar({ forcar: true })}
            aviso={epgErro && !epgCarregando ? 'Confira a internet e toque para tentar de novo. O guia vem de um site gratuito que às vezes fica fora do ar.' : undefined}
          />
        ) : null}
      </Secao>

      <Secao titulo="Player">
        {TAMANHOS.map((t) => (
          <Linha
            key={t.id}
            icone="text"
            titulo={`Legenda ${t.rotulo.toLowerCase()}`}
            onPress={() => usePreferenciasPlayer.getState().definir({ tamanhoLegenda: t.id })}
            selecionado={tamanhoLegenda === t.id}
          />
        ))}
        <Linha
          icone="language"
          titulo="Idioma da legenda"
          detalhe={nomeDoIdioma(idiomaLegenda)}
          onPress={
            idiomaLegenda
              ? () =>
                  Alert.alert(
                    'Esquecer o idioma da legenda?',
                    `Hoje o player escolhe "${nomeDoIdioma(idiomaLegenda)}" sozinho, porque foi a última escolha. Depois de esquecer, ele volta ao automático.`,
                    [
                      { text: 'Cancelar', style: 'cancel' },
                      { text: 'Esquecer', onPress: () => usePreferenciasPlayer.getState().definir({ idiomaLegenda: undefined }) },
                    ],
                  )
              : undefined
          }
        />
      </Secao>

      <Secao titulo="Arquivos no celular">
        <Linha
          icone="folder"
          titulo="Vídeos e áudios importados"
          detalhe={`${totalMidias} ${totalMidias === 1 ? 'arquivo' : 'arquivos'} · ${formatarTamanho(espaco)}`}
        />
        <Linha
          icone="trash"
          titulo="Apagar os arquivos do celular"
          perigo
          onPress={
            totalMidias
              ? () =>
                  Alert.alert(
                    'Apagar os arquivos do celular?',
                    `Os ${totalMidias} vídeos e áudios importados (${formatarTamanho(espaco)}) serão apagados. Servidores e add-ons não mudam. Não dá para desfazer.`,
                    [
                      { text: 'Cancelar', style: 'cancel' },
                      { text: 'Apagar', style: 'destructive', onPress: () => useBiblioteca.getState().limpar() },
                    ],
                  )
              : undefined
          }
        />
      </Secao>

      <Secao titulo="Histórico">
        <Linha
          icone="time"
          titulo="Limpar “Continue assistindo”"
          detalhe={`${itensContinuar} ${itensContinuar === 1 ? 'item' : 'itens'}`}
          onPress={itensContinuar ? limparContinuar : undefined}
        />
      </Secao>

      <Secao titulo="Sobre">
        <Linha icone="information-circle" titulo="Telinha" detalhe={`versão ${Constants.expoConfig?.version ?? '—'}`} />
        <Linha icone="globe" titulo="Lista de canais: iptv-org" detalhe="pública" onPress={() => Linking.openURL(URL_IPTV_ORG)} />
        <Linha icone="calendar" titulo="Programação: epgshare01" detalhe="gratuita" onPress={() => Linking.openURL(URL_EPG)} />
      </Secao>

      <PedirNome
        visivel={!!renomeando}
        titulo={renomeando?.tipo === 'addon' ? 'Renomear add-on' : 'Renomear servidor'}
        valorInicial={renomeando?.nome ?? ''}
        onConfirmar={(nome) => {
          if (!renomeando) return;
          if (renomeando.tipo === 'addon') useFontes.getState().renomearAddon(renomeando.id, nome);
          else useFontes.getState().renomear(renomeando.id, nome);
        }}
        onFechar={() => setRenomeando(null)}
      />
    </ScrollView>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  useTemaAtual();
  // A última linha não leva a divisória de baixo (ela ficaria colada na borda do cartão).
  const linhas = Children.toArray(children).filter(isValidElement) as ReactElement<LinhaProps>[];
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.secaoTitulo} accessibilityRole="header">{titulo}</Text>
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
  ultima?: boolean;
};

function Linha({ icone, titulo, detalhe, onPress, perigo, selecionado, chave, aviso, ultima }: LinhaProps) {
  useTemaAtual();
  const acao = chave ? chave.alternar : onPress;
  let direita: ReactNode = null;
  if (chave) {
    direita = (
      <Switch
        value={chave.valor}
        onValueChange={chave.alternar}
        trackColor={{ true: cores.destaque, false: cores.borda }}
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
      style={({ pressed }) => [styles.linha, ultima && { borderBottomWidth: 0 }, pressed && { opacity: 0.6 }]}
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
