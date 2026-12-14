export const welcomePhotos = [
  { id: 'nabawi', place: 'Mescid-i Nebevî', location: 'Medine, Suudi Arabistan', image: require('@/assets/images/welcome/nabawi.jpg'), position: '50% 50%', author: 'Meshari Alawfi', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Al-Masjid_an_Nabawi.jpg' },
  { id: 'suleymaniye', place: 'Süleymaniye Camii', location: 'İstanbul, Türkiye', image: require('@/assets/images/welcome/suleymaniye.jpg'), position: '50% 50%', author: 'Ahmetyi1maz', license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', sourceUrl: 'https://commons.wikimedia.org/wiki/File:S%C3%BCleymaniye_cami_dron.jpg' },
  { id: 'aqsa', place: 'Mescid-i Aksâ', location: 'Kudüs', image: require('@/assets/images/welcome/aqsa.jpg'), position: '65% 50%', author: 'David Shankbone', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Al-Aqsa_Mosque_by_David_Shankbone.jpg' },
] as const;
export type WelcomePhoto = typeof welcomePhotos[number];
