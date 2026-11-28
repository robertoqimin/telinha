import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { ComponentProps, ReactNode, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { mostrarOpcoes } from '../../components/FolhaOpcoes';
import { PedirNome } from '../../components/PedirNome';
import { useCanais } from '../../hooks/useCanais';
import { LISTA_PADRAO } from '../../sources/listasPadrao';
import { formatarTamanho, useBiblioteca, useEspacoBiblioteca } from '../../store/biblioteca';
import { useEpg } from '../../store/epg';
import { useFontes } from '../../store/fontes';
import { useHistorico } from '../../store/historico';
import { usePlaylists } from '../../store/playlists';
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

export default function Ajustes() {
  useTemaAtual();
  const playlists = usePlaylists((s) => s.playlists);
  const restaurarPadrao = usePlaylists((s) => s.restaurarPadrao);
  const canais = useCanais();
  const registros = useStatus((s) => s.registros);
  const verificando = useStatus((s) => s.verificando);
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
  const preferenciaTema = useTema((s) => s.preferencia);
  const totalMidias = useBiblioteca((s) => s.midias.length);
  const espaco = useEspacoBiblioteca();

  const servidores = useFontes((s) => s.servidores);
  const addons = useFontes((s) => s.addons);
  const [renomeando, setRenomeando] = useState<{ id: string; nome: string } | null>(null);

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
        { texto: 'Renomear', icone: 'pencil-outline', acao: () => setRenomeando({ id, nome: sv.nome }) },
        { texto: 'Sair do servidor', icone: 'log-out-outline', acao: sairDoServidor, perigo: true },
      ],
      sv.url,
    );
  }

  const noAr = canais.filter((c) => registros[c.id]?.s === 'no-ar').length;
  const temPadrao = playlists.some((p) => p.id === LISTA_PADRAO.id);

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
          <Linha key={sv.id} icone="server" titulo={sv.nome} detalhe={sv.usuario} onPress={() => opcoesServidor(sv.id)} />
        ))}
        <Linha
          icone="extension-puzzle"
          titulo="Add-ons do Stremio"
          detalhe={`${addons.length} ${addons.length === 1 ? 'add-on' : 'add-ons'}`}
          onPress={() => router.push('/fontes/addon')}
        />
        <Linha icone="add-circle" titulo="Adicionar lista ou fonte" onPress={escolherOQueAdicionar} />
        {!temPadrao && (
          <Linha icone="refresh-circle" titulo="Restaurar lista padrão" onPress={restaurarPadrao} />
        )}
      </Secao>

      <Secao titulo="Aparência">
        {OPCOES_TEMA.map((o) => (
          <Linha
            key={o.id}
            icone={o.icone}
            titulo={o.rotulo}
            onPress={() => useTema.getState().definir(o.id)}
            selecionado={preferenciaTema === o.id}
            direita={
              preferenciaTema === o.id ? <Ionicons name="checkmark" size={20} color={cores.destaque} /> : <View />
            }
          />
        ))}
      </Secao>

      <Secao titulo="Canais">
        <Linha
          icone="pulse"
          titulo="Verificar canais agora"
          detalhe={verificando ? `${feitos}/${total}` : `${noAr} de ${canais.length} no ar`}
          onPress={() => useStatus.getState().verificar(canais, { forcar: true })}
        />
        <Linha
          icone="eye-off"
          titulo="Mostrar canais fora do ar"
          direita={
            <Switch
              value={mostrarForaDoAr}
              onValueChange={alternarMostrarForaDoAr}
              trackColor={{ true: cores.destaque, false: cores.borda }}
            />
          }
        />
      </Secao>

      <Secao titulo="Programação (Agora passando)">
        <Linha
          icone="calendar"
          titulo="Mostrar programação"
          direita={
            <Switch
              value={epgAtivo}
              onValueChange={alternarEpg}
              trackColor={{ true: cores.destaque, false: cores.borda }}
            />
          }
        />
        {epgAtivo && (
          <Linha
            icone="refresh"
            titulo="Atualizar programação"
            detalhe={epgCarregando ? 'baixando…' : epgErro ? 'falhou' : tempoRelativo(epgAtualizadoEm || undefined)}
            onPress={() => useEpg.getState().atualizar({ forcar: true })}
          />
        )}
      </Secao>

      <Secao titulo="Biblioteca">
        <Linha
          icone="folder"
          titulo="Espaço usado"
          detalhe={`${totalMidias} ${totalMidias === 1 ? 'arquivo' : 'arquivos'} · ${formatarTamanho(espaco)}`}
        />
        <Linha
          icone="trash"
          titulo="Apagar toda a biblioteca"
          perigo
          onPress={
            totalMidias
              ? () =>
                  Alert.alert(
                    'Apagar toda a biblioteca?',
                    `Os ${totalMidias} arquivos (${formatarTamanho(espaco)}) serão apagados do celular. Não dá para desfazer.`,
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
          detalhe={`${historico} ${historico === 1 ? 'item' : 'itens'}`}
          onPress={
            historico
              ? () =>
                  Alert.alert('Limpar histórico?', 'Os canais recentes saem da aba Início.', [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Limpar', style: 'destructive', onPress: () => useHistorico.getState().limpar() },
                  ])
              : undefined
          }
        />
      </Secao>

      <Text style={styles.versao}>Telinha · versão {Constants.expoConfig?.version ?? '—'}</Text>
      <PedirNome
        visivel={!!renomeando}
        titulo="Renomear servidor"
        valorInicial={renomeando?.nome ?? ''}
        onConfirmar={(nome) => renomeando && useFontes.getState().renomear(renomeando.id, nome)}
        onFechar={() => setRenomeando(null)}
      />
    </ScrollView>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  useTemaAtual();
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.secaoTitulo}>{titulo}</Text>
      <View style={styles.grupo}>{children}</View>
    </View>
  );
}

type LinhaProps = {
  icone: ComponentProps<typeof Ionicons>['name'];
  titulo: string;
  detalhe?: string;
  direita?: ReactNode;
  onPress?: () => void;
  perigo?: boolean;
  /** Opção escolhida numa lista de opções (leitor de tela). */
  selecionado?: boolean;
};

function Linha({ icone, titulo, detalhe, direita, onPress, perigo, selecionado }: LinhaProps) {
  useTemaAtual();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.linha, pressed && { opacity: 0.6 }]}
      accessibilityRole={selecionado !== undefined ? 'radio' : onPress ? 'button' : undefined}
      accessibilityState={selecionado !== undefined ? { checked: selecionado } : undefined}
    >
      <Ionicons name={icone} size={20} color={perigo ? cores.erro : cores.destaque} />
      <Text style={[styles.linhaTitulo, perigo && { color: cores.erro }, perigo && !onPress && { opacity: 0.5 }]}>{titulo}</Text>
      {detalhe ? <Text style={styles.detalhe}>{detalhe}</Text> : null}
      {direita ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={cores.textoSecundario} /> : null)}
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
  linhaTitulo: { color: cores.texto, fontSize: 16, flex: 1 },
  detalhe: { color: cores.textoSecundario, fontSize: 14 },
  versao: { color: cores.textoSecundario, textAlign: 'center', fontSize: 12 },
}));
