import ContentCollection from './content-collection';
import { siyerChapters } from '@/constants/siyer';
export default function SiyerScreen() {
  return <ContentCollection kind="siyer" title="Siyer-i Nebî" subtitle="16 ayrıntılı bölümle Mekke’den Medine’ye bir hayat yolculuğu." items={siyerChapters} />;
}
