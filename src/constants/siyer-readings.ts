// AYETIZ adaptation; source revisions and CC BY-SA 4.0 attribution: siyer.ts.
import metadata from './siyer-chapter-metadata.json';
import { siyerNarratives } from './siyer-narratives';

export const expandedSiyer = metadata.map(chapter => {
  const sections = siyerNarratives[chapter.id];
  if (!sections) throw new Error('Missing siyer narrative: ' + chapter.id);
  return { ...chapter, sections };
});
