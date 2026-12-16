import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Botao, Campo, MensagemErro } from '../../components/Form';
import { JanelaCentral } from '../../components/JanelaCentral';
import { LeitorQr, LER_QR } from '../../components/LeitorQr';
import { mensagemDe } from '@telinha/core/sources/erro';
import { instalar } from '@telinha/core/sources/stremio';
import { useFontes } from '../../store/fontes';
import { criarEstilos, useTemaAtual } from '../../theme';
import { avisar } from '../../components/Dialogo';

/** Instala um add-on do Stremio pelo link do manifesto (ou QR code). Gerenciar fica em fontes/addons. */
export default function AdicionarAddon() {
  useTemaAtual();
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
      if (addon.manifesto.catalogs?.length) {
        router.back();
        return;
      }
      avisar(
        `${addon.manifesto.name} instalado`,
        'Esse add-on não tem catálogo próprio: os links dele aparecem quando você abre um filme ou episódio de outro add-on.',
        () => router.back(),
      );
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setInstalando(false);
    }
  }

  return (
    <JanelaCentral titulo="Adicionar add-on">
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
          autoFocus
          onSubmitEditing={() => confirmar()}
        />
        <View style={styles.linha}>
          <View style={{ flex: 1 }}>
            <Botao rotulo="Instalar" icone="download" onPress={() => confirmar()} carregando={instalando} desativado={!link.trim()} />
          </View>
          {LER_QR ? (
            <View style={{ flex: 1 }}>
              <Botao rotulo="Ler QR code" icone="qr-code" variante="secundario" onPress={() => setLendoQr(true)} />
            </View>
          ) : null}
        </View>
        <MensagemErro texto={erro} />
        <Text style={styles.ajuda}>
          Cole o link que termina em manifest.json (o link stremio:// do botão Instalar também serve). Só tocam links de vídeo
          diretos; links de torrent aparecem, mas não tocam no Telinha. Instale apenas add-ons de conteúdo que você tem direito
          de assistir.
        </Text>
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
    </JanelaCentral>
  );
}

const styles = criarEstilos((cores) => ({
  container: { padding: 16, gap: 14 },
  linha: { flexDirection: 'row', gap: 10 },
  ajuda: { color: cores.textoSecundario, fontSize: 13 },
}));
