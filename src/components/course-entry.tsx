import { useAppTheme } from '@/hooks/use-theme';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { AppText as Text } from './app-text';
import { DesignIcon } from './design-ui';
import { useAppStyles } from './app-ui';
import { learningCourseCatalog } from '@/constants/learning-course-catalog';
import { useTodayCopy } from '@/hooks/use-today-copy';
export default function CourseEntry({ courseId }: { courseId: string }) {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
 const {language}=useTodayCopy();const en=language==='en';const course=learningCourseCatalog.find(item=>item.id===courseId);if(!course)return null;
 return <Pressable accessibilityRole="button" accessibilityLabel={course.title[language]} testID={`course-entry-${course.id}`} onPress={()=>router.push({pathname:'/ogren/[id]',params:{id:course.id}})} style={({pressed})=>[s.card,{backgroundColor:t.surface,gap:10},pressed&&s.dim]}><View style={s.between}><Text style={s.eyebrow}>{en?'GO DEEPER':'DAHA YAKINDAN ÖĞREN'}</Text><DesignIcon name={course.icon} size={22}/></View><Text style={s.heading}>{course.title[language]}</Text><Text style={s.body}>{course.description[language]}</Text><View style={s.between}><Text style={[s.small,{fontWeight:'600'}]}>{en?'Open the detailed learning guide':'Ayrıntılı öğrenme rehberini aç'}</Text><DesignIcon name="arrow" size={18}/></View></Pressable>;
}
