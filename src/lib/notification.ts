// Notification API 包裝：冇權限／唔支援時，由 in-app banner 代替
export type PermissionState = NotificationPermission | 'unsupported';

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function permissionState(): PermissionState {
  return notificationsSupported() ? Notification.permission : 'unsupported';
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function showNotification(title: string, body: string, tag: string): Promise<boolean> {
  if (permissionState() !== 'granted') return false;
  const icon = new URL('icons/192.png', document.baseURI).href;
  const options: NotificationOptions = { body, tag, icon, badge: icon, lang: 'zh-HK' };
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) {
      await reg.showNotification(title, options);
      return true;
    }
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

export function slotLabel(slot: 'morning' | 'evening'): string {
  return slot === 'morning' ? '朝早' : '夜晚';
}

export function reminderText(slot: 'morning' | 'evening'): { title: string; body: string } {
  return {
    title: `${slotLabel(slot)}量血壓時間`,
    body: `而家係時候量血壓，記低一筆啦。`,
  };
}
