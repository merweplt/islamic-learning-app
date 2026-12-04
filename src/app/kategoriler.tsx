import { learningCourseCatalog } from '@/constants/learning-course-catalog';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Page, RowLink } from '@/components/app-ui';
import { beginners, featured, libraryCategories, recommendations } from '@/constants/library-catalog';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { useHydrated } from '@/hooks/use-hydrated';
export default function Categories() {
  const { grup } = useLocalSearchParams<{ grup?: string }>(); const { language } = useTodayCopy(); const en = language === 'en'; const hydrated = useHydrated();
  const group = hydrated ? grup : undefined;
  if(group==='rehberler')return <Page title={en?'Learning paths':'Öğrenme yolları'} subtitle={en?'Detailed reading, practice and reflection in every guide.':'Her rehberde ayrıntılı okumalar, uygulamalar ve düşünme alanları.'}>{learningCourseCatalog.map(course=><RowLink key={course.id} title={course.title[language]} detail={course.description[language]} icon={course.icon} onPress={()=>router.push({pathname:'/ogren/[id]',params:{id:course.id}})}/>)}</Page>;
  const items = group === 'baslangic' ? beginners : group === 'konular' ? featured : group === 'oneriler' ? recommendations : libraryCategories;
  return <Page plain title={en ? 'Explore the Library' : 'Kütüphaneyi Keşfet'}>{items.map(item => <RowLink key={item.id} title={(en ? item.en : item.title).replace(/\n/g, ' ')} detail={en ? item.detailEn : item.detail} icon={item.icon} onPress={() => router.push(item.href)} />)}<Button title={en ? 'Profile and preferences' : 'Profil ve tercihler'} secondary onPress={() => router.push('/profil')} /></Page>;
}
