import { router, type Href } from 'expo-router';
import { Page } from '@/components/app-ui';
import { TodayAction } from '@/components/today-ui';
import { useTodayCopy } from '@/hooks/use-today-copy';

export default function ToolsScreen() {
  const { copy } = useTodayCopy();
  const tools = [
    { title: copy.counter, detail: copy.counterHint, icon: 'beads', href: '/dualar/sayac' },
    { title: copy.qibla, detail: copy.qiblaHint, icon: 'compass', href: '/kible' },
    { title: copy.times, detail: copy.chooseCity, icon: 'sun', href: '/vakitler' },
    { title: copy.notes, detail: copy.notesHint, icon: 'edit', href: '/defter' },
    { title: copy.reminders, detail: copy.remindersHint, icon: 'bell', href: '/profil' },
  ] as const;
  return <Page title={copy.tools} subtitle={copy.toolsHint}>{tools.map(tool => <TodayAction key={tool.href} title={tool.title} detail={tool.detail} icon={tool.icon} wide onPress={() => router.push(tool.href as Href)} />)}</Page>;
}
