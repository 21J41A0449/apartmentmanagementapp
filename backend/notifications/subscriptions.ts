import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { notificationsDB } from "./db";

export interface PushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface SubscribeToPushRequest {
  subscription: PushSubscription;
  userAgent?: string;
}

export interface PushSubscriptionRecord {
  id: number;
  userId: string;
  endpoint: string;
  p256dhKey: string;
  authKey: string;
  userAgent?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface NotificationPreferences {
  id: number;
  userId: string;
  maintenanceUpdates: boolean;
  paymentReminders: boolean;
  announcements: boolean;
  visitorArrivals: boolean;
  generalNotifications: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateNotificationPreferencesRequest {
  maintenanceUpdates?: boolean;
  paymentReminders?: boolean;
  announcements?: boolean;
  visitorArrivals?: boolean;
  generalNotifications?: boolean;
}

export interface ListSubscriptionsResponse {
  subscriptions: PushSubscriptionRecord[];
}

// Subscribes to push notifications.
export const subscribeToPush = api<SubscribeToPushRequest, PushSubscriptionRecord>(
  { auth: true, expose: true, method: "POST", path: "/notifications/subscribe" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (!req.subscription?.endpoint || !req.subscription?.keys?.p256dh || !req.subscription?.keys?.auth) {
      throw APIError.invalidArgument("Invalid push subscription data");
    }
    
    // Check if subscription already exists
    const existing = await notificationsDB.queryRow<{id: number}>`
      SELECT id FROM push_subscriptions 
      WHERE endpoint = ${req.subscription.endpoint}
    `;
    
    if (existing) {
      // Update existing subscription
      await notificationsDB.exec`
        UPDATE push_subscriptions 
        SET user_id = ${auth.userID}, 
            p256dh_key = ${req.subscription.keys.p256dh},
            auth_key = ${req.subscription.keys.auth},
            user_agent = ${req.userAgent},
            is_active = true,
            updated_at = NOW()
        WHERE id = ${existing.id}
      `;
      
      const subscription = await notificationsDB.queryRow<PushSubscriptionRecord>`
        SELECT id, user_id as "userId", endpoint, p256dh_key as "p256dhKey", 
               auth_key as "authKey", user_agent as "userAgent", is_active as "isActive",
               created_at as "createdAt", updated_at as "updatedAt"
        FROM push_subscriptions 
        WHERE id = ${existing.id}
      `;
      
      return subscription!;
    }
    
    // Create new subscription
    const result = await notificationsDB.queryRow<{id: number}>`
      INSERT INTO push_subscriptions (user_id, endpoint, p256dh_key, auth_key, user_agent)
      VALUES (${auth.userID}, ${req.subscription.endpoint}, ${req.subscription.keys.p256dh}, 
              ${req.subscription.keys.auth}, ${req.userAgent})
      RETURNING id
    `;
    
    const subscription = await notificationsDB.queryRow<PushSubscriptionRecord>`
      SELECT id, user_id as "userId", endpoint, p256dh_key as "p256dhKey", 
             auth_key as "authKey", user_agent as "userAgent", is_active as "isActive",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM push_subscriptions 
      WHERE id = ${result!.id}
    `;
    
    return subscription!;
  }
);

// Unsubscribes from push notifications.
export const unsubscribeFromPush = api<{endpoint: string}, void>(
  { auth: true, expose: true, method: "DELETE", path: "/notifications/unsubscribe" },
  async (req) => {
    const auth = getAuthData()!;
    
    await notificationsDB.exec`
      UPDATE push_subscriptions 
      SET is_active = false, updated_at = NOW()
      WHERE endpoint = ${req.endpoint} AND user_id = ${auth.userID}
    `;
  }
);

// Lists user's push subscriptions.
export const listSubscriptions = api<void, ListSubscriptionsResponse>(
  { auth: true, expose: true, method: "GET", path: "/notifications/subscriptions" },
  async () => {
    const auth = getAuthData()!;
    
    const subscriptions = await notificationsDB.queryAll<PushSubscriptionRecord>`
      SELECT id, user_id as "userId", endpoint, p256dh_key as "p256dhKey", 
             auth_key as "authKey", user_agent as "userAgent", is_active as "isActive",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM push_subscriptions 
      WHERE user_id = ${auth.userID} AND is_active = true
      ORDER BY created_at DESC
    `;
    
    return { subscriptions };
  }
);

// Gets user's notification preferences.
export const getNotificationPreferences = api<void, NotificationPreferences>(
  { auth: true, expose: true, method: "GET", path: "/notifications/preferences" },
  async () => {
    const auth = getAuthData()!;
    
    let preferences = await notificationsDB.queryRow<NotificationPreferences>`
      SELECT id, user_id as "userId", maintenance_updates as "maintenanceUpdates",
             payment_reminders as "paymentReminders", announcements, visitor_arrivals as "visitorArrivals",
             general_notifications as "generalNotifications", created_at as "createdAt", 
             updated_at as "updatedAt"
      FROM notification_preferences 
      WHERE user_id = ${auth.userID}
    `;
    
    if (!preferences) {
      // Create default preferences
      const result = await notificationsDB.queryRow<{id: number}>`
        INSERT INTO notification_preferences (user_id)
        VALUES (${auth.userID})
        RETURNING id
      `;
      
      preferences = await notificationsDB.queryRow<NotificationPreferences>`
        SELECT id, user_id as "userId", maintenance_updates as "maintenanceUpdates",
               payment_reminders as "paymentReminders", announcements, visitor_arrivals as "visitorArrivals",
               general_notifications as "generalNotifications", created_at as "createdAt", 
               updated_at as "updatedAt"
        FROM notification_preferences 
        WHERE id = ${result!.id}
      `;
    }
    
    return preferences!;
  }
);

// Updates user's notification preferences.
export const updateNotificationPreferences = api<UpdateNotificationPreferencesRequest, NotificationPreferences>(
  { auth: true, expose: true, method: "PUT", path: "/notifications/preferences" },
  async (req) => {
    const auth = getAuthData()!;
    
    const updates: string[] = [];
    const values: any[] = [];
    
    if (req.maintenanceUpdates !== undefined) {
      updates.push(`maintenance_updates = $${values.length + 1}`);
      values.push(req.maintenanceUpdates);
    }
    if (req.paymentReminders !== undefined) {
      updates.push(`payment_reminders = $${values.length + 1}`);
      values.push(req.paymentReminders);
    }
    if (req.announcements !== undefined) {
      updates.push(`announcements = $${values.length + 1}`);
      values.push(req.announcements);
    }
    if (req.visitorArrivals !== undefined) {
      updates.push(`visitor_arrivals = $${values.length + 1}`);
      values.push(req.visitorArrivals);
    }
    if (req.generalNotifications !== undefined) {
      updates.push(`general_notifications = $${values.length + 1}`);
      values.push(req.generalNotifications);
    }
    
    if (updates.length === 0) {
      throw APIError.invalidArgument("No preferences to update");
    }
    
    updates.push(`updated_at = $${values.length + 1}`);
    values.push(new Date());
    
    values.push(auth.userID);
    
    const query = `
      UPDATE notification_preferences 
      SET ${updates.join(', ')}
      WHERE user_id = $${values.length}
    `;
    
    await notificationsDB.rawExec(query, ...values);
    
    const preferences = await notificationsDB.queryRow<NotificationPreferences>`
      SELECT id, user_id as "userId", maintenance_updates as "maintenanceUpdates",
             payment_reminders as "paymentReminders", announcements, visitor_arrivals as "visitorArrivals",
             general_notifications as "generalNotifications", created_at as "createdAt", 
             updated_at as "updatedAt"
      FROM notification_preferences 
      WHERE user_id = ${auth.userID}
    `;
    
    if (!preferences) {
      throw APIError.notFound("Notification preferences not found");
    }
    
    return preferences;
  }
);
