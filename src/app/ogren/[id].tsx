import { useLocalSearchParams } from 'expo-router';
import { learningCourseCatalog } from '@/constants/learning-course-catalog';
import LearningGuideScreen from '@/components/learning-guide-screen';
export function generateStaticParams() { return learningCourseCatalog.map(course => ({ id: course.id })); }
export default function LearningCourseRoute() { const { id } = useLocalSearchParams<{ id: string }>(); return <LearningGuideScreen courseId={id} />; }
