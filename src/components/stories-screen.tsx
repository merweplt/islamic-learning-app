import { useLocalSearchParams } from 'expo-router';
import LearningGuideScreen from './learning-guide-screen';
export default function StoriesScreen() { const { bolum }=useLocalSearchParams<{bolum?:string}>();return <LearningGuideScreen courseId="kissalar" initialUnitId={bolum}/>; }
