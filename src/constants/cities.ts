// Approximate urban-centre coordinates; never prayer times. Results are explicitly
// labelled city-centre calculations. Precise district / official-timetable integration is separate.
export const cityCoordinates: Record<string, { latitude: number; longitude: number }> = {
  'Adana': { latitude: 37.0000, longitude: 35.3213 },
  'Ankara': { latitude: 39.9334, longitude: 32.8597 },
  'Antalya': { latitude: 36.8969, longitude: 30.7133 },
  'Bursa': { latitude: 40.1950, longitude: 29.0600 },
  'Diyarbakır': { latitude: 37.9144, longitude: 40.2306 },
  'Erzurum': { latitude: 39.9043, longitude: 41.2679 },
  'Gaziantep': { latitude: 37.0662, longitude: 37.3833 },
  'İstanbul': { latitude: 41.0082, longitude: 28.9784 },
  'İzmir': { latitude: 38.4237, longitude: 27.1428 },
  'Kayseri': { latitude: 38.7205, longitude: 35.4826 },
  'Konya': { latitude: 37.8746, longitude: 32.4932 },
  'Mersin': { latitude: 36.8121, longitude: 34.6415 },
  'Samsun': { latitude: 41.2867, longitude: 36.3300 },
  'Şanlıurfa': { latitude: 37.1674, longitude: 38.7955 },
  'Trabzon': { latitude: 41.0027, longitude: 39.7168 },
  'Van': { latitude: 38.5012, longitude: 43.3730 },
};
