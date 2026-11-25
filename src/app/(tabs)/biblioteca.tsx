import { EmptyState } from '../../components/EmptyState';

export default function Biblioteca() {
  return (
    <EmptyState
      icone="albums-outline"
      titulo="Sua biblioteca está vazia"
      texto="Em breve você vai poder adicionar vídeos e áudios baixados (MP4, MKV, MP3)."
    />
  );
}
