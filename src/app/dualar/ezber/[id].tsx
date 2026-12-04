import { publishedDevotions } from '@/services/devotions';
export function generateStaticParams() { return publishedDevotions.map(({ id }) => ({ id })); }
export { default } from '@/components/devotion-memorize';
