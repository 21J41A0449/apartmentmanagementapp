import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { paymentsDB } from "./db";
import { authDB } from "../auth/db";
import { sendPaymentNotification } from "../notifications/push";

export type PaymentType = "rent" | "maintenance" | "utility" | "parking" | "other";
export type PaymentStatus = "pending" | "paid" | "overdue" | "cancelled";
export type PaymentMethod = "upi" | "card" | "bank_transfer" | "cash" | "cheque";

export interface CreatePaymentDueRequest {
  userId: string;
  type: PaymentType;
  title: string;
  description?: string;
  amount: number;
  dueDate: Date;
}

export interface PaymentDue {
  id: number;
  userId: string;
  type: PaymentType;
  title: string;
  description?: string;
  amount: number;
  dueDate: Date;
  status: PaymentStatus;
  apartmentNumber?: string;
  block?: string;
  floor?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Payment {
  id: number;
  dueId: number;
  userId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  transactionId?: string;
  paymentDate: Date;
  status: "pending" | "completed" | "failed" | "refunded";
  notes?: string;
  createdAt: Date;
}

export interface ListPaymentDuesResponse {
  dues: PaymentDue[];
}

export interface ListPaymentsResponse {
  payments: Payment[];
}

export interface CreatePaymentRequest {
  dueId: number;
  amount: number;
  paymentMethod: PaymentMethod;
  transactionId?: string;
  notes?: string;
}

// Creates a new payment due (admin only).
export const createDue = api<CreatePaymentDueRequest, PaymentDue>(
  { auth: true, expose: true, method: "POST", path: "/payments/dues" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin") {
      throw APIError.permissionDenied("Only admins can create payment dues");
    }
    
    // Get user's apartment info
    const user = await authDB.queryRow<{apartmentNumber?: string, block?: string, floor?: number}>`
      SELECT apartment_number as "apartmentNumber", block, floor 
      FROM users 
      WHERE id = ${req.userId}
    `;
    
    const result = await paymentsDB.queryRow<{id: number}>`
      INSERT INTO payment_dues (
        user_id, type, title, description, amount, due_date,
        apartment_number, block, floor
      )
      VALUES (
        ${req.userId}, ${req.type}, ${req.title}, ${req.description}, ${req.amount}, ${req.dueDate},
        ${user?.apartmentNumber}, ${user?.block}, ${user?.floor}
      )
      RETURNING id
    `;
    
    const due = await paymentsDB.queryRow<PaymentDue>`
      SELECT id, user_id as "userId", type, title, description, amount, due_date as "dueDate",
             status, apartment_number as "apartmentNumber", block, floor,
             created_at as "createdAt", updated_at as "updatedAt"
      FROM payment_dues 
      WHERE id = ${result!.id}
    `;
    
    // Send notification to user about new payment due
    try {
      await sendPaymentNotification(
        req.userId,
        "New Payment Due",
        `You have a new ${req.type} payment due: ${req.title} - ₹${req.amount}. Due date: ${req.dueDate.toLocaleDateString()}`,
        { 
          dueId: result!.id,
          type: req.type,
          amount: req.amount,
          dueDate: req.dueDate.toISOString()
        }
      );
    } catch (error) {
      console.error('Failed to send payment notification:', error);
    }
    
    return due!;
  }
);

// Lists payment dues for the current user.
export const listDues = api<void, ListPaymentDuesResponse>(
  { auth: true, expose: true, method: "GET", path: "/payments/dues" },
  async () => {
    const auth = getAuthData()!;
    
    let query: string;
    let params: any[];
    
    if (auth.role === "resident") {
      query = `
        SELECT id, user_id as "userId", type, title, description, amount, due_date as "dueDate",
               status, apartment_number as "apartmentNumber", block, floor,
               created_at as "createdAt", updated_at as "updatedAt"
        FROM payment_dues 
        WHERE user_id = $1
        ORDER BY due_date ASC, created_at DESC
      `;
      params = [auth.userID];
    } else {
      query = `
        SELECT id, user_id as "userId", type, title, description, amount, due_date as "dueDate",
               status, apartment_number as "apartmentNumber", block, floor,
               created_at as "createdAt", updated_at as "updatedAt"
        FROM payment_dues 
        ORDER BY due_date ASC, created_at DESC
      `;
      params = [];
    }
    
    const dues = await paymentsDB.rawQueryAll<PaymentDue>(query, ...params);
    
    // Update overdue status
    await paymentsDB.exec`
      UPDATE payment_dues 
      SET status = 'overdue', updated_at = NOW()
      WHERE status = 'pending' AND due_date < CURRENT_DATE
    `;
    
    return { dues };
  }
);

// Creates a payment for a due.
export const createPayment = api<CreatePaymentRequest, Payment>(
  { auth: true, expose: true, method: "POST", path: "/payments" },
  async (req) => {
    const auth = getAuthData()!;
    
    // Verify the due exists and belongs to the user (if resident)
    const due = await paymentsDB.queryRow<{userId: string, amount: number, status: string, title: string}>`
      SELECT user_id as "userId", amount, status, title
      FROM payment_dues 
      WHERE id = ${req.dueId}
    `;
    
    if (!due) {
      throw APIError.notFound("Payment due not found");
    }
    
    if (auth.role === "resident" && due.userId !== auth.userID) {
      throw APIError.permissionDenied("Access denied");
    }
    
    if (due.status === "paid") {
      throw APIError.invalidArgument("Payment due is already paid");
    }
    
    if (due.status === "cancelled") {
      throw APIError.invalidArgument("Payment due is cancelled");
    }
    
    // Create payment record
    const result = await paymentsDB.queryRow<{id: number}>`
      INSERT INTO payments (
        due_id, user_id, amount, payment_method, transaction_id, notes
      )
      VALUES (
        ${req.dueId}, ${due.userId}, ${req.amount}, ${req.paymentMethod}, ${req.transactionId}, ${req.notes}
      )
      RETURNING id
    `;
    
    // Update due status to paid
    await paymentsDB.exec`
      UPDATE payment_dues 
      SET status = 'paid', updated_at = NOW()
      WHERE id = ${req.dueId}
    `;
    
    const payment = await paymentsDB.queryRow<Payment>`
      SELECT id, due_id as "dueId", user_id as "userId", amount, payment_method as "paymentMethod",
             transaction_id as "transactionId", payment_date as "paymentDate", status, notes,
             created_at as "createdAt"
      FROM payments 
      WHERE id = ${result!.id}
    `;
    
    // Send payment confirmation notification
    try {
      await sendPaymentNotification(
        due.userId,
        "Payment Confirmed",
        `Your payment of ₹${req.amount} for "${due.title}" has been processed successfully.`,
        { 
          paymentId: result!.id,
          dueId: req.dueId,
          amount: req.amount,
          paymentMethod: req.paymentMethod,
          transactionId: req.transactionId
        }
      );
    } catch (error) {
      console.error('Failed to send payment notification:', error);
    }
    
    return payment!;
  }
);

// Lists payments for the current user.
export const listPayments = api<void, ListPaymentsResponse>(
  { auth: true, expose: true, method: "GET", path: "/payments" },
  async () => {
    const auth = getAuthData()!;
    
    let query: string;
    let params: any[];
    
    if (auth.role === "resident") {
      query = `
        SELECT id, due_id as "dueId", user_id as "userId", amount, payment_method as "paymentMethod",
               transaction_id as "transactionId", payment_date as "paymentDate", status, notes,
               created_at as "createdAt"
        FROM payments 
        WHERE user_id = $1
        ORDER BY payment_date DESC
      `;
      params = [auth.userID];
    } else {
      query = `
        SELECT id, due_id as "dueId", user_id as "userId", amount, payment_method as "paymentMethod",
               transaction_id as "transactionId", payment_date as "paymentDate", status, notes,
               created_at as "createdAt"
        FROM payments 
        ORDER BY payment_date DESC
      `;
      params = [];
    }
    
    const payments = await paymentsDB.rawQueryAll<Payment>(query, ...params);
    
    return { payments };
  }
);
