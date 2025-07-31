import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { notificationsDB } from "./db";
import { secret } from "encore.dev/config";

const vapidPublicKey = secret("VAPIDPublicKey");
const vapidPrivateKey = secret("VAPIDPrivateKey");
const vapidSubject = secret("VAPIDSubject");

export type NotificationType = "maintenance" | "payment" | "announcement" | "visitor" | "general";

export interface SendNotificationRequest {
  userIds?: string[];
  title: string;
  body: string;
  type: NotificationType;
  data?: Record<string, any>;
  url?: string;
}

export interface NotificationLog {
  id: number;
  userId: string;
  title: string;
  body: string;
  type: NotificationType;
  data?: Record<string, any>;
  sentAt: Date;
  deliveryStatus: "sent" | "delivered" | "failed";
  errorMessage?: string;
}

export interface ListNotificationLogsResponse {
  logs: NotificationLog[];
}

export interface GetVAPIDPublicKeyResponse {
  publicKey: string;
}

// Gets the VAPID public key for client-side subscription.
export const getVAPIDPublicKey = api<void, GetVAPIDPublicKeyResponse>(
  { auth: true, expose: true, method: "GET", path: "/notifications/vapid-key" },
  async () => {
    return { publicKey: vapidPublicKey() };
  }
);

// Sends push notifications to specified users or all users.
export const sendNotification = api<SendNotificationRequest, {sent: number, failed: number}>(
  { auth: true, expose: true, method: "POST", path: "/notifications/send" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin") {
      throw APIError.permissionDenied("Only admins can send notifications");
    }
    
    let targetUserIds = req.userIds;
    
    if (!targetUserIds || targetUserIds.length === 0) {
      // Send to all users with active subscriptions
      const users = await notificationsDB.queryAll<{userId: string}>`
        SELECT DISTINCT user_id as "userId" 
        FROM push_subscriptions 
        WHERE is_active = true
      `;
      targetUserIds = users.map(u => u.userId);
    }
    
    let sent = 0;
    let failed = 0;
    
    for (const userId of targetUserIds) {
      try {
        await sendNotificationToUser(userId, req);
        sent++;
      } catch (error) {
        console.error(`Failed to send notification to user ${userId}:`, error);
        failed++;
      }
    }
    
    return { sent, failed };
  }
);

// Internal function to send notification to a specific user
async function sendNotificationToUser(
  userId: string, 
  notification: Omit<SendNotificationRequest, 'userIds'>
): Promise<void> {
  // Check user preferences
  const preferences = await notificationsDB.queryRow<{
    maintenanceUpdates: boolean;
    paymentReminders: boolean;
    announcements: boolean;
    visitorArrivals: boolean;
    generalNotifications: boolean;
  }>`
    SELECT maintenance_updates as "maintenanceUpdates", payment_reminders as "paymentReminders",
           announcements, visitor_arrivals as "visitorArrivals", general_notifications as "generalNotifications"
    FROM notification_preferences 
    WHERE user_id = ${userId}
  `;
  
  // Check if user wants this type of notification
  if (preferences) {
    const shouldSend = (
      (notification.type === 'maintenance' && preferences.maintenanceUpdates) ||
      (notification.type === 'payment' && preferences.paymentReminders) ||
      (notification.type === 'announcement' && preferences.announcements) ||
      (notification.type === 'visitor' && preferences.visitorArrivals) ||
      (notification.type === 'general' && preferences.generalNotifications)
    );
    
    if (!shouldSend) {
      return; // User has disabled this type of notification
    }
  }
  
  // Get user's active subscriptions
  const subscriptions = await notificationsDB.queryAll<{
    endpoint: string;
    p256dhKey: string;
    authKey: string;
  }>`
    SELECT endpoint, p256dh_key as "p256dhKey", auth_key as "authKey"
    FROM push_subscriptions 
    WHERE user_id = ${userId} AND is_active = true
  `;
  
  if (subscriptions.length === 0) {
    return; // No active subscriptions
  }
  
  const payload = JSON.stringify({
    title: notification.title,
    body: notification.body,
    icon: '/icon-192x192.png',
    badge: '/badge-72x72.png',
    data: {
      ...notification.data,
      type: notification.type,
      url: notification.url || '/',
    },
    actions: [
      {
        action: 'view',
        title: 'View',
      },
      {
        action: 'dismiss',
        title: 'Dismiss',
      },
    ],
  });
  
  let deliveryStatus: "sent" | "delivered" | "failed" = "sent";
  let errorMessage: string | undefined;
  
  try {
    // Send to all user's subscriptions
    const promises = subscriptions.map(async (subscription) => {
      try {
        await sendWebPush(subscription, payload);
      } catch (error) {
        console.error('Failed to send to subscription:', error);
        // If subscription is invalid, mark it as inactive
        if (error instanceof Error && (error.message.includes('410') || error.message.includes('invalid'))) {
          await notificationsDB.exec`
            UPDATE push_subscriptions 
            SET is_active = false, updated_at = NOW()
            WHERE endpoint = ${subscription.endpoint}
          `;
        }
        throw error;
      }
    });
    
    await Promise.all(promises);
    deliveryStatus = "delivered";
  } catch (error) {
    deliveryStatus = "failed";
    errorMessage = error instanceof Error ? error.message : 'Unknown error';
  }
  
  // Log the notification
  await notificationsDB.exec`
    INSERT INTO notification_logs (user_id, title, body, type, data, delivery_status, error_message)
    VALUES (${userId}, ${notification.title}, ${notification.body}, ${notification.type}, 
            ${JSON.stringify(notification.data || {})}, ${deliveryStatus}, ${errorMessage})
  `;
}

// Mock web push function - in a real implementation, you'd use a library like 'web-push'
async function sendWebPush(
  subscription: { endpoint: string; p256dhKey: string; authKey: string },
  payload: string
): Promise<void> {
  // This is a simplified mock implementation
  // In a real app, you would use the 'web-push' library:
  // 
  // import webpush from 'web-push';
  // 
  // webpush.setVapidDetails(
  //   vapidSubject(),
  //   vapidPublicKey(),
  //   vapidPrivateKey()
  // );
  // 
  // await webpush.sendNotification({
  //   endpoint: subscription.endpoint,
  //   keys: {
  //     p256dh: subscription.p256dhKey,
  //     auth: subscription.authKey,
  //   }
  // }, payload);
  
  console.log('Sending web push notification:', {
    endpoint: subscription.endpoint,
    payload: JSON.parse(payload),
  });
  
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 100));
}

// Lists notification logs for the current user.
export const listNotificationLogs = api<void, ListNotificationLogsResponse>(
  { auth: true, expose: true, method: "GET", path: "/notifications/logs" },
  async () => {
    const auth = getAuthData()!;
    
    let query: string;
    let params: any[];
    
    if (auth.role === "admin") {
      query = `
        SELECT id, user_id as "userId", title, body, type, data, sent_at as "sentAt",
               delivery_status as "deliveryStatus", error_message as "errorMessage"
        FROM notification_logs 
        ORDER BY sent_at DESC
        LIMIT 100
      `;
      params = [];
    } else {
      query = `
        SELECT id, user_id as "userId", title, body, type, data, sent_at as "sentAt",
               delivery_status as "deliveryStatus", error_message as "errorMessage"
        FROM notification_logs 
        WHERE user_id = $1
        ORDER BY sent_at DESC
        LIMIT 50
      `;
      params = [auth.userID];
    }
    
    const logs = await notificationsDB.rawQueryAll<NotificationLog>(query, ...params);
    
    return { logs };
  }
);

// Helper functions for sending specific types of notifications
export async function sendMaintenanceNotification(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, any>
): Promise<void> {
  await sendNotificationToUser(userId, {
    title,
    body,
    type: 'maintenance',
    data,
    url: '/maintenance',
  });
}

export async function sendPaymentNotification(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, any>
): Promise<void> {
  await sendNotificationToUser(userId, {
    title,
    body,
    type: 'payment',
    data,
    url: '/payments',
  });
}

export async function sendAnnouncementNotification(
  userIds: string[],
  title: string,
  body: string,
  data?: Record<string, any>
): Promise<void> {
  for (const userId of userIds) {
    await sendNotificationToUser(userId, {
      title,
      body,
      type: 'announcement',
      data,
      url: '/announcements',
    });
  }
}

export async function sendVisitorNotification(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, any>
): Promise<void> {
  await sendNotificationToUser(userId, {
    title,
    body,
    type: 'visitor',
    data,
    url: '/visitors',
  });
}
