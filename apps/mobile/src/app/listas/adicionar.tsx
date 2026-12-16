import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Botao, Campo, MensagemErro } from '../../components/Form';
import { JanelaCentral } from '../../components/JanelaCentral';
import { LeitorQr, LER_QR } from '../../components/LeitorQr';
import { ErroLista } from '@telinha/core/sources/baixarLista';
import { Previa, previaDeArquivo, previaDeUrl, urlValida } from '../../sources/previa';
import { usePlaylists } from '../../store/playlists';
import { useStatus } from '../../store/status';
import { cores, criarEstilos, useTemaAtual } from '../../theme';

type Modo = 'url' | 'arquivo' | 'avulso';

const MODOS: { id: Modo; rotulo: string; icone: 'link' | 'document-text' | 'tv' }[] = [
  { id: 'url', rotulo: 'Link', icone: 'link' },
  { id: 'arquivo', rotulo: 'Arquivo', icone: 'document-text' },
  { id: 'avulso', rotulo: 'Canal avulso', icone: 'tv' },
];

function mensagem(e: unknown) {
  return e instanceof ErroLista ? e.message : 'Algo deu errado. Tente de novo.';
}

export default function AdicionarLista() {
  useTemaAtual();
  const [modo, setModo] = useState<Modo>('url');
  const [nome, setNome] = useState('');
  const [url, setUrl] = useState('');
  const [grupo, setGrupo] = useState('');
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [arquivoNome, setArquivoNome] = useState<string>();
  const [validando, setValidando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string>();
  const [lendoQr, setLendoQr] = useState(false);

  const adicionarPlaylist = usePlaylists((s) => s.adicionarPlaylist);
  const adicionarCanalAvulso = usePlaylists((s) => s.adicionarCanalAvulso);

  function trocarModo(m: Modo) {
    setModo(m);
    setPrevia(null);
    setErro(undefined);
  }

  async function validarUrl(link = url) {
    setErro(undefined);
    setPrevia(null);
    setValidando(true);
    try {
      setPrevia(await previaDeUrl(link));
    } catch (e) {
      setErro(mensagem(e));
    } finally {
      setValidando(false);
    }
  }

  /** QR code lido: preenche o link e já mostra a prévia. */
  function qrLido(texto: string) {
    if (!urlValida(texto)) return 'Esse QR code não tem um link de lista (http:// ou https://).';
    setLendoQr(false);
    setModo('url');
    setUrl(texto);
    validarUrl(texto);
  }

  async function escolherArquivo() {
    setErro(undefined);
    const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.[0]) return;
    const arquivo = r.assets[0];
    setArquivoNome(arquivo.name);
    if (!nome) setNome(arquivo.name.replace(/\.(m3u8?|txt)$/i, ''));
    setValidando(true);
    setPrevia(null);
    try {
      setPrevia(await previaDeArquivo(arquivo.uri));
    } catch (e) {
      setErro(mensagem(e));
    } finally {
      setValidando(false);
    }
  }

  async function confirmar() {
    setErro(undefined);
    setSalvando(true);
    try {
      if (modo === 'avulso') {
        if (!urlValida(url)) throw new ErroLista('Digite o link do canal começando com http:// ou https://');
        await adicionarCanalAvulso({ nome, url, grupo });
      } else if (previa) {
        const nova = await adicionarPlaylist({
          nome,
          tipo: modo,
          url: modo === 'url' ? url.trim() : undefined,
          texto: previa.texto,
        });
        // Verifica logo os canais da lista nova.
        const canais = usePlaylists.getState().canaisPorLista[nova.id] ?? [];
        useStatus.getState().verificar(canais);
      }
      router.back();
    } catch (e) {
      setErro(mensagem(e));
      setSalvando(false);
    }
  }

  return (
    <JanelaCentral titulo="Adicionar lista">
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.abas} accessibilityRole="tablist">
          {MODOS.map((m) => {
            const ativo = m.id === modo;
            return (
              <Pressable
                key={m.id}
                onPress={() => trocarModo(m.id)}
                style={[styles.aba, ativo && styles.abaAtiva]}
                accessibilityRole="tab"
                accessibilityState={{ selected: ativo }}
              >
                <Ionicons name={m.icone} size={16} color={ativo ? '#fff' : cores.textoSecundario} />
                <Text style={[styles.abaTexto, ativo && { color: '#fff' }]}>{m.rotulo}</Text>
              </Pressable>
            );
          })}
        </View>

        {modo !== 'avulso' && (
          <Campo rotulo="Nome da lista" value={nome} onChangeText={setNome} placeholder="Ex.: Canais de esporte" />
        )}

        {modo === 'url' && (
          <>
            <Campo
              rotulo="Link da lista (.m3u)"
              value={url}
              onChangeText={(t) => {
                setUrl(t);
                setPrevia(null);
              }}
              placeholder="https://exemplo.com/lista.m3u"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              onSubmitEditing={() => validarUrl()}
            />
            <View style={styles.linhaBotoes}>
              <View style={{ flex: 1 }}>
                <Botao
                  rotulo="Validar link"
                  icone="search"
                  variante="secundario"
                  onPress={() => validarUrl()}
                  carregando={validando}
                  desativado={!url.trim()}
                />
              </View>
              {LER_QR ? (
                <View style={{ flex: 1 }}>
                  <Botao rotulo="Ler QR code" icone="qr-code" variante="secundario" onPress={() => setLendoQr(true)} />
                </View>
              ) : null}
            </View>
          </>
        )}

        {modo === 'arquivo' && (
          <>
            <Botao
              rotulo={arquivoNome ? 'Escolher outro arquivo' : 'Escolher arquivo .m3u'}
              icone="folder-open"
              variante="secundario"
              onPress={escolherArquivo}
              carregando={validando}
            />
            {arquivoNome ? <Text style={styles.ajuda}>Arquivo: {arquivoNome}</Text> : null}
          </>
        )}

        {modo === 'avulso' && (
          <>
            <Text style={styles.ajuda}>Adicione um único canal pelo link do stream (.m3u8, .mp4…).</Text>
            <Campo rotulo="Nome do canal" value={nome} onChangeText={setNome} placeholder="Ex.: TV Câmara" />
            <Campo
              rotulo="Link do stream"
              value={url}
              onChangeText={setUrl}
              placeholder="https://exemplo.com/canal/index.m3u8"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <Campo rotulo="Categoria (opcional)" value={grupo} onChangeText={setGrupo} placeholder="Ex.: Notícias" />
          </>
        )}

        <MensagemErro texto={erro} />

        {previa && (
          <View style={styles.previa}>
            <Ionicons name="checkmark-circle" size={28} color={cores.noAr} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.previaTitulo}>
                {previa.totalCanais} {previa.totalCanais === 1 ? 'canal' : 'canais'}, {previa.totalCategorias}{' '}
                {previa.totalCategorias === 1 ? 'categoria' : 'categorias'}
              </Text>
              <Text style={styles.ajuda} numberOfLines={2}>
                {previa.exemplos.join(' · ')}
              </Text>
            </View>
          </View>
        )}

        {(previa || modo === 'avulso') && (
          <Botao
            rotulo={modo === 'avulso' ? 'Adicionar canal' : 'Adicionar lista'}
            icone="add"
            onPress={confirmar}
            carregando={salvando}
            desativado={modo === 'avulso' && !url.trim()}
          />
        )}
      </ScrollView>
      <LeitorQr visivel={lendoQr} onLido={qrLido} onFechar={() => setLendoQr(false)} />
    </KeyboardAvoidingView>
    </JanelaCentral>
  );
}

const styles = criarEstilos((cores) => ({
  container: { padding: 16, gap: 16 },
  abas: { flexDirection: 'row', gap: 6, padding: 4, borderRadius: 12, backgroundColor: cores.superficie },
  aba: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 9 },
  abaAtiva: { backgroundColor: cores.destaque },
  abaTexto: { color: cores.textoSecundario, fontWeight: '600', fontSize: 13 },
  linhaBotoes: { flexDirection: 'row', gap: 10 },
  ajuda: { color: cores.textoSecundario, fontSize: 13 },
  previa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    backgroundColor: cores.sucessoFundo,
  },
  previaTitulo: { color: cores.texto, fontSize: 16, fontWeight: '700' },
}));
