export const elifbaLetters = [
  { letter: 'ا', name: 'Elif' }, { letter: 'ب', name: 'Be' }, { letter: 'ت', name: 'Te' }, { letter: 'ث', name: 'Se' },
  { letter: 'ج', name: 'Cim' }, { letter: 'ح', name: 'Ha' }, { letter: 'خ', name: 'Hı' }, { letter: 'د', name: 'Dal' },
  { letter: 'ذ', name: 'Zel' }, { letter: 'ر', name: 'Ra' }, { letter: 'ز', name: 'Ze' }, { letter: 'س', name: 'Sin' },
  { letter: 'ش', name: 'Şın' }, { letter: 'ص', name: 'Sad' }, { letter: 'ض', name: 'Dad' }, { letter: 'ط', name: 'Tı' },
  { letter: 'ظ', name: 'Zı' }, { letter: 'ع', name: 'Ayn' }, { letter: 'غ', name: 'Gayn' }, { letter: 'ف', name: 'Fe' },
  { letter: 'ق', name: 'Kaf' }, { letter: 'ك', name: 'Kef' }, { letter: 'ل', name: 'Lâm' }, { letter: 'م', name: 'Mim' },
  { letter: 'ن', name: 'Nun' }, { letter: 'ه', name: 'He' }, { letter: 'و', name: 'Vav' }, { letter: 'ي', name: 'Ye' },
] as const;

export const elifbaVowels = [
  { title: 'Üstün', mark: '\u064e', example: 'بَ', detail: 'Harfin üstündeki kısa, eğik çizgidir. Harfi kısa bir a/e sesiyle okumaya yardımcı olur.' },
  { title: 'Esre', mark: '\u0650', example: 'بِ', detail: 'Harfin altındaki kısa, eğik çizgidir. Harfi kısa bir i sesiyle okumaya yardımcı olur.' },
  { title: 'Ötre', mark: '\u064f', example: 'بُ', detail: 'Harfin üstündeki küçük vav biçimli işarettir. Harfi kısa bir u sesiyle okumaya yardımcı olur.' },
] as const;

export const elifbaQuestions = [
  { prompt: 'Be harfini bul.', options: ['ب', 'ت', 'ث', 'ن'], answer: 'ب', explanation: 'Be harfinin altında bir nokta bulunur.' },
  { prompt: 'Te harfini bul.', options: ['ن', 'ب', 'ت', 'ث'], answer: 'ت', explanation: 'Te harfinin üstünde iki nokta bulunur.' },
  { prompt: 'Cim harfini bul.', options: ['ح', 'خ', 'ع', 'ج'], answer: 'ج', explanation: 'Cim harfinin altında bir nokta bulunur.' },
  { prompt: 'Şın harfini bul.', options: ['س', 'ش', 'ص', 'ض'], answer: 'ش', explanation: 'Şın harfinin üstünde üç nokta bulunur.' },
  { prompt: 'Üstün taşıyan örneği bul.', options: ['بِ', 'بُ', 'بَ', 'بْ'], answer: 'بَ', explanation: 'Üstün, harfin üstündeki kısa eğik çizgidir.' },
  { prompt: 'Esre taşıyan örneği bul.', options: ['بَ', 'بْ', 'بُ', 'بِ'], answer: 'بِ', explanation: 'Esre, harfin altındaki kısa eğik çizgidir.' },
  { prompt: 'Ötre taşıyan örneği bul.', options: ['بُ', 'بَ', 'بِ', 'بْ'], answer: 'بُ', explanation: 'Ötre, harfin üstündeki küçük vav biçimli işarettir.' },
] as const;

export const elifbaSource = 'https://kuran.diyanet.gov.tr/elifba/';
