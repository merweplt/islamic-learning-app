import { todayCopy } from '@/constants/today-copy';
import { useLearning } from './use-learning';
export function useTodayCopy() {
  const { data } = useLearning();
  const language = data.reader.language;
  return { language, copy: todayCopy[language], locale: language === 'en' ? 'en-GB' : 'tr-TR' };
}
