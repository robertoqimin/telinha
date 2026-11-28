import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Botao, Campo, MensagemErro } from '../../components/Form';
import { LeitorQr } from '../../components/LeitorQr';
import { mensagemDe } from '../../sources/erro';
import { AddonStremio, instalar, nomeDoAddon } from '../../sources/stremio';
import { useFontes } from '../../store/fontes';
import { cores, criarEstilos, useTemaAtual } from '../../theme';

function recursosDe(a: AddonStremio) {
  const nomes = (a.manifesto.resources ?? []).map((r) => (typeof r === 'string' ? r : r.name));
  const r: string[] = [];
  if (a.manifesto.catalogs?.length) r.push(`${a.manifesto.catalogs.length} ${a.manifesto.catalogs.length === 1 ? 'catálogo' : 'catálogos'}`);
  if (nomes.includes('meta')) r.push('detalhes');
  if (nomes.includes('stream')) r.push('links de vídeo');
  return r.join(' · ');
}

/** Instala add-ons do Stremio pelo link do manifesto e lista os instalados. */
export default function AddonsStremio() {
  useTemaAtual();
  const addons = useFontes((s) => s.addons);
  const [link, setLink] = useState('');
  const [instalando, setInstalando] = useState(false);
  const [erro, setErro] = useState<string>();
  const [lendoQr, setLendoQr] = useState(false);

  async function confirmar(texto = link) {
    setErro(undefined);
    setInstalando(true);
    try {
      const addon = await instalar(texto);
      useFontes.getState().instalarAddon(addon);
      setLink('');
      if (addon.manifesto.catalogs?.length) router.back();
      else
        Alert.alert(
          `${addon.manifesto.name} instalado`,
          'Esse add-on não tem catálogo próprio: os links dele aparecem quando você abre um filme ou episódio de outro add-on.',
        );
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setInstalando(false);
    }
  }

  function remover(a: AddonStremio) {
    Alert.alert('Remover add-on?', `"${nomeDoAddon(a)}" sai da Biblioteca.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => useFontes.getState().removerAddon(a.id) },
    ]);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Campo
          rotulo="Link do add-on"
          value={link}
          onChangeText={setLink}
          placeholder="https://exemplo.com/manifest.json"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          onSubmitEditing={() => confirmar()}
        />
        <View style={styles.linha}>
          <View style={{ flex: 1 }}>
            <Botao rotulo="Instalar" icone="download" onPress={() => confirmar()} carregando={instalando} desativado={!link.trim()} />
          </View>
          <View style={{ flex: 1 }}>
            <Botao rotulo="Ler QR code" icone="qr-code" variante="secundario" onPress={() => setLendoQr(true)} />
          </View>
        </View>
        <MensagemErro texto={erro} />
        <Text style={styles.ajuda}>
          Cole o link que termina em manifest.json (o link stremio:// do botão Instalar também serve). Só tocam links de vídeo
          diretos; links de torrent aparecem, mas não tocam no Telinha. Instale apenas add-ons de conteúdo que você tem direito
          de assistir.
        </Text>

        {addons.length ? <Text style={styles.secao}>Instalados</Text> : null}
        {addons.map((a) => (
          <View key={a.id} style={styles.addon}>
            <View style={styles.logo}>
              {a.manifesto.logo ? (
                <Image source={{ uri: a.manifesto.logo }} style={StyleSheet.absoluteFill} contentFit="contain" />
              ) : (
                <Ionicons name="extension-puzzle" size={22} color={cores.textoSecundario} />
              )}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.nome} numberOfLines={1}>
                {nomeDoAddon(a)}
                {a.manifesto.version ? <Text style={styles.versao}>  v{a.manifesto.version}</Text> : null}
              </Text>
              <Text style={styles.ajuda} numberOfLines={1}>{recursosDe(a)}</Text>
              {a.manifesto.description ? <Text style={styles.ajuda} numberOfLines={2}>{a.manifesto.description}</Text> : null}
            </View>
            <Pressable onPress={() => remover(a)} hitSlop={10} accessibilityLabel={`Remover ${nomeDoAddon(a)}`}>
              <Ionicons name="trash-outline" size={20} color={cores.erro} />
            </Pressable>
          </View>
        ))}
      </ScrollView>
      <LeitorQr
        visivel={lendoQr}
        onLido={(texto) => {
          if (!/^(https?|stremio):\/\//i.test(texto)) return 'Esse QR code não tem um link de add-on.';
          setLendoQr(false);
          setLink(texto);
          confirmar(texto);
        }}
        onFechar={() => setLendoQr(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = criarEstilos((cores) => ({
  container: { padding: 16, gap: 14 },
  linha: { flexDirection: 'row', gap: 10 },
  ajuda: { color: cores.textoSecundario, fontSize: 13 },
  secao: { color: cores.texto, fontSize: 16, fontWeight: '700', marginTop: 8 },
  addon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nome: { color: cores.texto, fontSize: 15, fontWeight: '600' },
  versao: { color: cores.textoSecundario, fontSize: 12, fontWeight: '400' },
}));
