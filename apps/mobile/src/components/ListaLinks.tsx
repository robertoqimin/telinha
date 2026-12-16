import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ComponentProps, useEffect, useMemo } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useCarregar } from '../hooks/useCarregar';
import { useLimiteDeQualidade } from '../hooks/useLimiteDeQualidade';
import { rotuloDaAltura } from '@telinha/core/qualidade';
import * as st from '@telinha/core/sources/stremio';
import { formatarDuracao } from '../store/biblioteca';
import { temBarraSuperior } from '../tamanhos';
import { useFontes } from '../store/fontes';
import { useProgressoStremio } from '../store/progressoStremio';
import { montarParaTocar, ParaTocar, useReproducaoStremio } from '../store/reproducaoStremio';
import { cores, criarEstilos, useTemaAtual } from '../theme';
import { avisar } from './Dialogo';

export type Contexto = ParaTocar['progresso'];

const ICONES: Record<st.ComoTocar, ComponentProps<typeof Ionicons>['name']> = {
  player: 'play-circle',
  youtube: 'logo-youtube',
  externo: 'open-outline',
  torrent: 'magnet',
  desconhecido: 'help-circle-outline',
};

const AVISOS: Partial<Record<st.ComoTocar, string>> = {
  youtube: 'Abre no YouTube',
  externo: 'Abre fora do app',
  torrent: 'Torrent: não toca no Telinha',
  desconhecido: 'Formato não suportado',
};

let ultimaAbertura = 0;

/** Toca um link no player do app (ou abre fora, se for YouTube ou site). */
export function usarLink(s: st.StreamDoAddon, contexto: Contexto, meta?: st.Meta) {
  const como = st.comoTocar(s);
  if (como === 'player' && s.url) {
    if (Date.now() - ultimaAbertura < 1000) return;
    ultimaAbertura = Date.now();
    useReproducaoStremio.getState().definir(montarParaTocar(s, contexto, meta));
    router.push('/stremio/assistir');
  } else if (como === 'youtube' && s.ytId) {
    Linking.openURL(`https://www.youtube.com/watch?v=${encodeURIComponent(s.ytId)}`).catch(() => {});
  } else if (como === 'externo' && s.externalUrl) {
    Linking.openURL(s.externalUrl).catch(() => avisar('Não consegui abrir esse link.'));
  } else {
    avisar('Esse link não toca aqui', como === 'torrent' ? 'O Telinha só toca links de vídeo diretos, não torrents.' : undefined);
  }
}

type Props = {
  tipo: string;
  videoId: string;
  contexto: Contexto;
  meta?: st.Meta;
  /** Avisa os links achados (ex.: o botão "Assistir" da página do filme toca o primeiro). */
  aoCarregar?: (links: st.StreamDoAddon[]) => void;
};

/** Links de vídeo de todos os add-ons para um filme ou episódio. */
export function ListaLinks({ tipo, videoId, contexto, meta, aoCarregar }: Props) {
  useTemaAtual();
  // Com a barra no topo (computador), adicionar fica no botão Adicionar dela, e não no + da Biblioteca.
  const caminhoAddon = temBarraSuperior(useWindowDimensions().width) ? 'Adicionar (no topo)' : 'Biblioteca → +';
  const addons = useFontes((s) => s.addons);
  const salvo = useProgressoStremio((s) => s.itens[videoId]);
  const temQuemAtenda = addons.some((a) => st.atende(a, 'stream', tipo, videoId));
  const { dados: brutos, carregando, erro, recarregar } = useCarregar(
    temQuemAtenda ? () => st.streams(addons, tipo, videoId).then(st.ordenarStreams) : null,
    [addons, tipo, videoId],
  );
  // Nos dados móveis, os links dentro do limite de qualidade vêm primeiro (o "Assistir" usa o primeiro).
  const limite = useLimiteDeQualidade();
  const { itens: dados, recomendado } = useMemo(
    () => (brutos ? st.ordenarStreamsPeloLimite(brutos, limite.altura) : { itens: undefined, recomendado: undefined }),
    [brutos, limite.altura],
  );
  useEffect(() => {
    if (dados) aoCarregar?.(dados);
    // Sem add-on de links ou com erro: nada para tocar (o botão "Assistir" deixa de esperar).
    else if (!temQuemAtenda || erro) aoCarregar?.([]);
  }, [dados, aoCarregar, temQuemAtenda, erro]);

  if (!temQuemAtenda) {
    return (
      <Aviso
        icone="link-outline"
        texto={`Nenhum add-on instalado tem links de vídeo para isso. Instale um add-on de links em ${caminhoAddon} → Add-on do Stremio.`}
      />
    );
  }
  if (carregando && !dados) {
    return (
      <View style={styles.carregando}>
        <ActivityIndicator color={cores.destaque} />
        <Text style={styles.detalhe}>Procurando links nos add-ons…</Text>
      </View>
    );
  }
  if (erro) return <Aviso icone="cloud-offline-outline" texto={erro} acao={{ rotulo: 'Tentar de novo', onPress: recarregar }} />;
  if (!dados?.length) return <Aviso icone="sad-outline" texto="Os add-ons não encontraram links para isso." acao={{ rotulo: 'Procurar de novo', onPress: recarregar }} />;

  const tocaveis = dados.filter((s) => st.comoTocar(s) === 'player').length;
  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.resumo}>
        {dados.length} {dados.length === 1 ? 'link' : 'links'}
        {tocaveis < dados.length ? ` · ${tocaveis} ${tocaveis === 1 ? 'toca' : 'tocam'} no app` : ''}
        {salvo?.posicao ? ` · você parou em ${formatarDuracao(salvo.posicao)}` : ''}
      </Text>
      {dados.map((s, i) => {
        const como = st.comoTocar(s);
        const { nome, detalhe } = st.rotuloStream(s);
        const aviso = AVISOS[como];
        const inativo = como === 'torrent' || como === 'desconhecido';
        const altura = st.resolucaoDoStream(s);
        const acimaDoLimite = !!limite.altura && !!altura && altura > limite.altura && como === 'player';
        const extra = s === recomendado ? 'Recomendado nos dados móveis' : acimaDoLimite ? 'Gasta mais dados' : '';
        return (
          <Pressable
            key={`${s.addonId}-${i}`}
            onPress={() => usarLink(s, contexto, meta)}
            style={({ pressed }) => [styles.link, inativo && { opacity: 0.55 }, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityLabel={[nome, altura ? rotuloDaAltura(altura) : '', extra, detalhe, s.addonNome, aviso].filter(Boolean).join(', ')}
          >
            <Ionicons name={ICONES[como]} size={26} color={como === 'player' ? cores.destaque : cores.textoSecundario} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.linhaNome}>
                {altura ? (
                  <View style={[styles.selo, acimaDoLimite && styles.seloAcima]}>
                    <Text style={styles.seloTexto}>{rotuloDaAltura(altura)}</Text>
                  </View>
                ) : null}
                <Text style={[styles.nome, { flexShrink: 1 }]} numberOfLines={2}>{nome}</Text>
              </View>
              {extra ? <Text style={[styles.extra, acimaDoLimite && { color: cores.textoSecundario }]}>{extra}</Text> : null}
              {detalhe ? <Text style={styles.detalhe} numberOfLines={3}>{detalhe}</Text> : null}
              <Text style={styles.origem} numberOfLines={1}>
                {s.addonNome}
                {aviso ? ` · ${aviso}` : ''}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function Aviso({
  icone,
  texto,
  acao,
}: {
  icone: ComponentProps<typeof Ionicons>['name'];
  texto: string;
  acao?: { rotulo: string; onPress: () => void };
}) {
  return (
    <View style={styles.aviso}>
      <Ionicons name={icone} size={22} color={cores.textoSecundario} />
      <Text style={[styles.detalhe, { flex: 1 }]}>{texto}</Text>
      {acao ? (
        <Pressable onPress={acao.onPress} hitSlop={8}>
          <Text style={styles.acao}>{acao.rotulo}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  carregando: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  resumo: { color: cores.textoSecundario, fontSize: 13 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  nome: { color: cores.texto, fontSize: 14, fontWeight: '600' },
  linhaNome: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  selo: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, backgroundColor: cores.destaque },
  seloAcima: { backgroundColor: cores.textoSecundario },
  seloTexto: { color: '#fff', fontSize: 11, fontWeight: '800' },
  extra: { color: cores.noAr, fontSize: 12, fontWeight: '600' },
  detalhe: { color: cores.textoSecundario, fontSize: 12 },
  origem: { color: cores.textoSecundario, fontSize: 11, fontWeight: '600' },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, backgroundColor: cores.superficie },
  acao: { color: cores.destaque, fontWeight: '600' },
}));
