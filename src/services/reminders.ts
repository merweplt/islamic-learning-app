import { Platform } from 'react-native';
const identifier = 'ayetiz-daily-reflection';
export async function getDailyReminder() {
  if (Platform.OS === 'web') return false;
  const notifications = await import('expo-notifications');
  const permission = await notifications.getPermissionsAsync();
  const scheduled = await notifications.getAllScheduledNotificationsAsync();
  return permission.granted && scheduled.some(n => n.identifier === identifier);
}
export async function enableDailyReminder() {
  if (Platform.OS === 'web') throw new Error('Yerel hatırlatmalar bu web sürümünde desteklenmiyor.');
  const notifications = await import('expo-notifications');
  if (Platform.OS === 'android') await notifications.setNotificationChannelAsync('ayetiz-reflection', { name: 'Günlük tefekkür', importance: notifications.AndroidImportance.DEFAULT });
  const permission = await notifications.getPermissionsAsync();
  if (!permission.granted && !(await notifications.requestPermissionsAsync()).granted) throw new Error('Bildirim izni verilmedi. Hatırlatma açılmadı.');
  notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });
  return notifications.scheduleNotificationAsync({ identifier, content: { title: 'Kendine küçük bir durak ayır.', body: 'Bugünden bir şükür notu veya düşünce bırakabilirsin.', data: { route: '/gunum' } }, trigger: { type: notifications.SchedulableTriggerInputTypes.DAILY, hour: 21, minute: 30, channelId: 'ayetiz-reflection' } });
}
export async function disableDailyReminder() { if (Platform.OS !== 'web') { const notifications = await import('expo-notifications'); await notifications.cancelScheduledNotificationAsync(identifier); } }
