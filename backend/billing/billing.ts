import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { billingDB } from "./db";

export type SubscriptionStatus = "trial" | "active" | "cancelled" | "expired";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export interface Subscription {
  id: number;
  userId: string;
  status: SubscriptionStatus;
  trialStartDate: Date;
  trialEndDate: Date;
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface BillingPayment {
  id: number;
  subscriptionId: number;
  userId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethod?: string;
  transactionId?: string;
  billingPeriodStart: Date;
  billingPeriodEnd: Date;
  dueDate: Date;
  paidAt?: Date;
  createdAt: Date;
}

export interface CreateSubscriptionRequest {
  userId: string;
}

export interface GetSubscriptionResponse {
  subscription: Subscription;
  daysRemaining: number;
  isTrialActive: boolean;
  nextPaymentDue?: BillingPayment;
}

export interface ListPaymentsResponse {
  payments: BillingPayment[];
}

export interface ProcessPaymentRequest {
  paymentId: number;
  paymentMethod: string;
  transactionId?: string;
}

const MONTHLY_PRICE = 1200; // ₹1200 per month
const TRIAL_DAYS = 30;

// Creates a new subscription with free trial.
export const createSubscription = api<CreateSubscriptionRequest, Subscription>(
  { auth: true, expose: true, method: "POST", path: "/billing/subscription" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin" && auth.userID !== req.userId) {
      throw APIError.permissionDenied("Access denied");
    }
    
    // Check if user already has a subscription
    const existing = await billingDB.queryRow<{id: number}>`
      SELECT id FROM subscriptions WHERE user_id = ${req.userId}
    `;
    
    if (existing) {
      throw APIError.alreadyExists("User already has a subscription");
    }
    
    const trialStartDate = new Date();
    const trialEndDate = new Date(trialStartDate);
    trialEndDate.setDate(trialEndDate.getDate() + TRIAL_DAYS);
    
    const result = await billingDB.queryRow<{id: number}>`
      INSERT INTO subscriptions (
        user_id, status, trial_start_date, trial_end_date
      )
      VALUES (
        ${req.userId}, 'trial', ${trialStartDate}, ${trialEndDate}
      )
      RETURNING id
    `;
    
    const subscription = await billingDB.queryRow<Subscription>`
      SELECT id, user_id as "userId", status, trial_start_date as "trialStartDate",
             trial_end_date as "trialEndDate", current_period_start as "currentPeriodStart",
             current_period_end as "currentPeriodEnd", cancelled_at as "cancelledAt",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM subscriptions 
      WHERE id = ${result!.id}
    `;
    
    return subscription!;
  }
);

// Gets the current user's subscription status.
export const getSubscription = api<void, GetSubscriptionResponse>(
  { auth: true, expose: true, method: "GET", path: "/billing/subscription" },
  async () => {
    const auth = getAuthData()!;
    
    const subscription = await billingDB.queryRow<Subscription>`
      SELECT id, user_id as "userId", status, trial_start_date as "trialStartDate",
             trial_end_date as "trialEndDate", current_period_start as "currentPeriodStart",
             current_period_end as "currentPeriodEnd", cancelled_at as "cancelledAt",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM subscriptions 
      WHERE user_id = ${auth.userID}
    `;
    
    if (!subscription) {
      throw APIError.notFound("No subscription found");
    }
    
    const now = new Date();
    const isTrialActive = subscription.status === "trial" && now <= subscription.trialEndDate;
    
    let daysRemaining = 0;
    if (isTrialActive) {
      daysRemaining = Math.ceil((subscription.trialEndDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    } else if (subscription.currentPeriodEnd) {
      daysRemaining = Math.ceil((subscription.currentPeriodEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    }
    
    // Get next payment due
    const nextPaymentDue = await billingDB.queryRow<BillingPayment>`
      SELECT id, subscription_id as "subscriptionId", user_id as "userId", amount, currency,
             status, payment_method as "paymentMethod", transaction_id as "transactionId",
             billing_period_start as "billingPeriodStart", billing_period_end as "billingPeriodEnd",
             due_date as "dueDate", paid_at as "paidAt", created_at as "createdAt"
      FROM billing_payments 
      WHERE subscription_id = ${subscription.id} AND status = 'pending'
      ORDER BY due_date ASC
      LIMIT 1
    `;
    
    return {
      subscription,
      daysRemaining,
      isTrialActive,
      nextPaymentDue: nextPaymentDue || undefined,
    };
  }
);

// Converts trial to paid subscription.
export const convertToPaid = api<void, Subscription>(
  { auth: true, expose: true, method: "POST", path: "/billing/subscription/convert" },
  async () => {
    const auth = getAuthData()!;
    
    const subscription = await billingDB.queryRow<{id: number, status: string}>`
      SELECT id, status FROM subscriptions WHERE user_id = ${auth.userID}
    `;
    
    if (!subscription) {
      throw APIError.notFound("No subscription found");
    }
    
    if (subscription.status !== "trial") {
      throw APIError.invalidArgument("Subscription is not in trial status");
    }
    
    const now = new Date();
    const currentPeriodStart = now;
    const currentPeriodEnd = new Date(now);
    currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);
    
    // Update subscription to active
    await billingDB.exec`
      UPDATE subscriptions 
      SET status = 'active', 
          current_period_start = ${currentPeriodStart},
          current_period_end = ${currentPeriodEnd},
          updated_at = NOW()
      WHERE id = ${subscription.id}
    `;
    
    // Create first payment
    const dueDate = new Date(currentPeriodEnd);
    dueDate.setDate(dueDate.getDate() - 7); // Due 7 days before period end
    
    await billingDB.exec`
      INSERT INTO billing_payments (
        subscription_id, user_id, amount, currency, status,
        billing_period_start, billing_period_end, due_date
      )
      VALUES (
        ${subscription.id}, ${auth.userID}, ${MONTHLY_PRICE}, 'INR', 'pending',
        ${currentPeriodStart}, ${currentPeriodEnd}, ${dueDate}
      )
    `;
    
    const updatedSubscription = await billingDB.queryRow<Subscription>`
      SELECT id, user_id as "userId", status, trial_start_date as "trialStartDate",
             trial_end_date as "trialEndDate", current_period_start as "currentPeriodStart",
             current_period_end as "currentPeriodEnd", cancelled_at as "cancelledAt",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM subscriptions 
      WHERE id = ${subscription.id}
    `;
    
    return updatedSubscription!;
  }
);

// Cancels the subscription.
export const cancelSubscription = api<void, Subscription>(
  { auth: true, expose: true, method: "POST", path: "/billing/subscription/cancel" },
  async () => {
    const auth = getAuthData()!;
    
    const subscription = await billingDB.queryRow<{id: number}>`
      SELECT id FROM subscriptions WHERE user_id = ${auth.userID}
    `;
    
    if (!subscription) {
      throw APIError.notFound("No subscription found");
    }
    
    await billingDB.exec`
      UPDATE subscriptions 
      SET status = 'cancelled', cancelled_at = NOW(), updated_at = NOW()
      WHERE id = ${subscription.id}
    `;
    
    const updatedSubscription = await billingDB.queryRow<Subscription>`
      SELECT id, user_id as "userId", status, trial_start_date as "trialStartDate",
             trial_end_date as "trialEndDate", current_period_start as "currentPeriodStart",
             current_period_end as "currentPeriodEnd", cancelled_at as "cancelledAt",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM subscriptions 
      WHERE id = ${subscription.id}
    `;
    
    return updatedSubscription!;
  }
);

// Lists billing payments for the current user.
export const listPayments = api<void, ListPaymentsResponse>(
  { auth: true, expose: true, method: "GET", path: "/billing/payments" },
  async () => {
    const auth = getAuthData()!;
    
    let query: string;
    let params: any[];
    
    if (auth.role === "admin") {
      query = `
        SELECT id, subscription_id as "subscriptionId", user_id as "userId", amount, currency,
               status, payment_method as "paymentMethod", transaction_id as "transactionId",
               billing_period_start as "billingPeriodStart", billing_period_end as "billingPeriodEnd",
               due_date as "dueDate", paid_at as "paidAt", created_at as "createdAt"
        FROM billing_payments 
        ORDER BY created_at DESC
      `;
      params = [];
    } else {
      query = `
        SELECT id, subscription_id as "subscriptionId", user_id as "userId", amount, currency,
               status, payment_method as "paymentMethod", transaction_id as "transactionId",
               billing_period_start as "billingPeriodStart", billing_period_end as "billingPeriodEnd",
               due_date as "dueDate", paid_at as "paidAt", created_at as "createdAt"
        FROM billing_payments 
        WHERE user_id = $1
        ORDER BY created_at DESC
      `;
      params = [auth.userID];
    }
    
    const payments = await billingDB.rawQueryAll<BillingPayment>(query, ...params);
    
    return { payments };
  }
);

// Processes a payment.
export const processPayment = api<ProcessPaymentRequest, BillingPayment>(
  { auth: true, expose: true, method: "POST", path: "/billing/payments/:paymentId/process" },
  async (req) => {
    const auth = getAuthData()!;
    
    const payment = await billingDB.queryRow<{userId: string, subscriptionId: number, status: string}>`
      SELECT user_id as "userId", subscription_id as "subscriptionId", status
      FROM billing_payments 
      WHERE id = ${req.paymentId}
    `;
    
    if (!payment) {
      throw APIError.notFound("Payment not found");
    }
    
    if (auth.role !== "admin" && payment.userId !== auth.userID) {
      throw APIError.permissionDenied("Access denied");
    }
    
    if (payment.status !== "pending") {
      throw APIError.invalidArgument("Payment is not pending");
    }
    
    // Mark payment as paid
    await billingDB.exec`
      UPDATE billing_payments 
      SET status = 'paid', 
          payment_method = ${req.paymentMethod},
          transaction_id = ${req.transactionId},
          paid_at = NOW()
      WHERE id = ${req.paymentId}
    `;
    
    // Extend subscription period
    const currentPeriodEnd = new Date();
    currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);
    
    await billingDB.exec`
      UPDATE subscriptions 
      SET current_period_end = ${currentPeriodEnd}, updated_at = NOW()
      WHERE id = ${payment.subscriptionId}
    `;
    
    // Create next payment
    const nextDueDate = new Date(currentPeriodEnd);
    nextDueDate.setDate(nextDueDate.getDate() - 7);
    
    const nextPeriodStart = new Date(currentPeriodEnd);
    const nextPeriodEnd = new Date(currentPeriodEnd);
    nextPeriodEnd.setMonth(nextPeriodEnd.getMonth() + 1);
    
    await billingDB.exec`
      INSERT INTO billing_payments (
        subscription_id, user_id, amount, currency, status,
        billing_period_start, billing_period_end, due_date
      )
      VALUES (
        ${payment.subscriptionId}, ${payment.userId}, ${MONTHLY_PRICE}, 'INR', 'pending',
        ${nextPeriodStart}, ${nextPeriodEnd}, ${nextDueDate}
      )
    `;
    
    const updatedPayment = await billingDB.queryRow<BillingPayment>`
      SELECT id, subscription_id as "subscriptionId", user_id as "userId", amount, currency,
             status, payment_method as "paymentMethod", transaction_id as "transactionId",
             billing_period_start as "billingPeriodStart", billing_period_end as "billingPeriodEnd",
             due_date as "dueDate", paid_at as "paidAt", created_at as "createdAt"
      FROM billing_payments 
      WHERE id = ${req.paymentId}
    `;
    
    return updatedPayment!;
  }
);

// Checks if user has active subscription access.
export const checkAccess = api<void, {hasAccess: boolean, reason?: string}>(
  { auth: true, expose: true, method: "GET", path: "/billing/access" },
  async () => {
    const auth = getAuthData()!;
    
    // Admins always have access
    if (auth.role === "admin") {
      return { hasAccess: true };
    }
    
    const subscription = await billingDB.queryRow<{
      status: string;
      trialEndDate: Date;
      currentPeriodEnd?: Date;
    }>`
      SELECT status, trial_end_date as "trialEndDate", current_period_end as "currentPeriodEnd"
      FROM subscriptions 
      WHERE user_id = ${auth.userID}
    `;
    
    if (!subscription) {
      return { hasAccess: false, reason: "No subscription found" };
    }
    
    const now = new Date();
    
    if (subscription.status === "trial") {
      if (now <= subscription.trialEndDate) {
        return { hasAccess: true };
      } else {
        return { hasAccess: false, reason: "Trial expired" };
      }
    }
    
    if (subscription.status === "active") {
      if (subscription.currentPeriodEnd && now <= subscription.currentPeriodEnd) {
        return { hasAccess: true };
      } else {
        return { hasAccess: false, reason: "Subscription expired" };
      }
    }
    
    return { hasAccess: false, reason: "Subscription not active" };
  }
);
