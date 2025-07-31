import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { visitorsDB } from "./db";
import { authDB } from "../auth/db";
import { sendVisitorNotification } from "../notifications/push";

export interface CreateVisitorApprovalRequest {
  visitorName: string;
  visitorPhone: string;
  purpose: string;
  expectedDate: Date;
  expectedTimeFrom?: string;
  expectedTimeTo?: string;
}

export interface VisitorApproval {
  id: number;
  userId: string;
  visitorName: string;
  visitorPhone: string;
  purpose: string;
  expectedDate: Date;
  expectedTimeFrom?: string;
  expectedTimeTo?: string;
  apartmentNumber?: string;
  block?: string;
  floor?: number;
  status: "approved" | "cancelled";
  createdAt: Date;
  updatedAt: Date;
}

export interface ListVisitorApprovalsResponse {
  approvals: VisitorApproval[];
}

export interface VisitorLog {
  id: number;
  approvalId?: number;
  visitorName: string;
  visitorPhone: string;
  purpose: string;
  apartmentNumber?: string;
  block?: string;
  floor?: number;
  entryTime: Date;
  exitTime?: Date;
  loggedBy: string;
  notes?: string;
  createdAt: Date;
}

export interface CreateVisitorLogRequest {
  approvalId?: number;
  visitorName: string;
  visitorPhone: string;
  purpose: string;
  apartmentNumber?: string;
  block?: string;
  floor?: number;
  notes?: string;
}

export interface UpdateVisitorLogRequest {
  id: number;
  exitTime?: Date;
  notes?: string;
}

export interface ListVisitorLogsResponse {
  logs: VisitorLog[];
}

// Creates a new visitor approval.
export const createApproval = api<CreateVisitorApprovalRequest, VisitorApproval>(
  { auth: true, expose: true, method: "POST", path: "/visitors/approvals" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "resident") {
      throw APIError.permissionDenied("Only residents can create visitor approvals");
    }
    
    // Get user's apartment info
    const user = await authDB.queryRow<{apartmentNumber?: string, block?: string, floor?: number}>`
      SELECT apartment_number as "apartmentNumber", block, floor 
      FROM users 
      WHERE id = ${auth.userID}
    `;
    
    const result = await visitorsDB.queryRow<{id: number}>`
      INSERT INTO visitor_approvals (
        user_id, visitor_name, visitor_phone, purpose, expected_date,
        expected_time_from, expected_time_to, apartment_number, block, floor
      )
      VALUES (
        ${auth.userID}, ${req.visitorName}, ${req.visitorPhone}, ${req.purpose}, ${req.expectedDate},
        ${req.expectedTimeFrom}, ${req.expectedTimeTo}, ${user?.apartmentNumber}, ${user?.block}, ${user?.floor}
      )
      RETURNING id
    `;
    
    const approval = await visitorsDB.queryRow<VisitorApproval>`
      SELECT id, user_id as "userId", visitor_name as "visitorName", visitor_phone as "visitorPhone",
             purpose, expected_date as "expectedDate", expected_time_from as "expectedTimeFrom",
             expected_time_to as "expectedTimeTo", apartment_number as "apartmentNumber",
             block, floor, status, created_at as "createdAt", updated_at as "updatedAt"
      FROM visitor_approvals 
      WHERE id = ${result!.id}
    `;
    
    // Send notification to user confirming visitor approval
    try {
      await sendVisitorNotification(
        auth.userID,
        "Visitor Pre-approved",
        `${req.visitorName} has been pre-approved for ${req.expectedDate.toLocaleDateString()}. Purpose: ${req.purpose}`,
        { 
          approvalId: result!.id,
          visitorName: req.visitorName,
          visitorPhone: req.visitorPhone,
          expectedDate: req.expectedDate.toISOString()
        }
      );
    } catch (error) {
      console.error('Failed to send visitor notification:', error);
    }
    
    return approval!;
  }
);

// Lists visitor approvals for the current user.
export const listApprovals = api<void, ListVisitorApprovalsResponse>(
  { auth: true, expose: true, method: "GET", path: "/visitors/approvals" },
  async () => {
    const auth = getAuthData()!;
    
    if (auth.role !== "resident") {
      throw APIError.permissionDenied("Only residents can view their approvals");
    }
    
    const approvals = await visitorsDB.queryAll<VisitorApproval>`
      SELECT id, user_id as "userId", visitor_name as "visitorName", visitor_phone as "visitorPhone",
             purpose, expected_date as "expectedDate", expected_time_from as "expectedTimeFrom",
             expected_time_to as "expectedTimeTo", apartment_number as "apartmentNumber",
             block, floor, status, created_at as "createdAt", updated_at as "updatedAt"
      FROM visitor_approvals 
      WHERE user_id = ${auth.userID}
      ORDER BY expected_date DESC, created_at DESC
    `;
    
    return { approvals };
  }
);

// Cancels a visitor approval.
export const cancelApproval = api<{id: number}, VisitorApproval>(
  { auth: true, expose: true, method: "PUT", path: "/visitors/approvals/:id/cancel" },
  async (req) => {
    const auth = getAuthData()!;
    
    const approval = await visitorsDB.queryRow<{userId: string, visitorName: string}>`
      SELECT user_id as "userId", visitor_name as "visitorName" 
      FROM visitor_approvals 
      WHERE id = ${req.id}
    `;
    
    if (!approval) {
      throw APIError.notFound("Visitor approval not found");
    }
    
    if (auth.role === "resident" && approval.userId !== auth.userID) {
      throw APIError.permissionDenied("Access denied");
    }
    
    await visitorsDB.exec`
      UPDATE visitor_approvals 
      SET status = 'cancelled', updated_at = NOW()
      WHERE id = ${req.id}
    `;
    
    const updatedApproval = await visitorsDB.queryRow<VisitorApproval>`
      SELECT id, user_id as "userId", visitor_name as "visitorName", visitor_phone as "visitorPhone",
             purpose, expected_date as "expectedDate", expected_time_from as "expectedTimeFrom",
             expected_time_to as "expectedTimeTo", apartment_number as "apartmentNumber",
             block, floor, status, created_at as "createdAt", updated_at as "updatedAt"
      FROM visitor_approvals 
      WHERE id = ${req.id}
    `;
    
    // Send notification about cancellation
    try {
      await sendVisitorNotification(
        approval.userId,
        "Visitor Approval Cancelled",
        `The visitor approval for ${approval.visitorName} has been cancelled.`,
        { 
          approvalId: req.id,
          visitorName: approval.visitorName,
          action: 'cancelled'
        }
      );
    } catch (error) {
      console.error('Failed to send visitor notification:', error);
    }
    
    return updatedApproval!;
  }
);

// Creates a visitor log entry (security staff only).
export const createLog = api<CreateVisitorLogRequest, VisitorLog>(
  { auth: true, expose: true, method: "POST", path: "/visitors/logs" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "staff" && auth.role !== "admin") {
      throw APIError.permissionDenied("Only staff can create visitor logs");
    }
    
    const result = await visitorsDB.queryRow<{id: number}>`
      INSERT INTO visitor_logs (
        approval_id, visitor_name, visitor_phone, purpose,
        apartment_number, block, floor, logged_by, notes
      )
      VALUES (
        ${req.approvalId}, ${req.visitorName}, ${req.visitorPhone}, ${req.purpose},
        ${req.apartmentNumber}, ${req.block}, ${req.floor}, ${auth.userID}, ${req.notes}
      )
      RETURNING id
    `;
    
    const log = await visitorsDB.queryRow<VisitorLog>`
      SELECT id, approval_id as "approvalId", visitor_name as "visitorName", 
             visitor_phone as "visitorPhone", purpose, apartment_number as "apartmentNumber",
             block, floor, entry_time as "entryTime", exit_time as "exitTime",
             logged_by as "loggedBy", notes, created_at as "createdAt"
      FROM visitor_logs 
      WHERE id = ${result!.id}
    `;
    
    // If this is linked to an approval, notify the resident
    if (req.approvalId) {
      try {
        const approval = await visitorsDB.queryRow<{userId: string}>`
          SELECT user_id as "userId" FROM visitor_approvals WHERE id = ${req.approvalId}
        `;
        
        if (approval) {
          await sendVisitorNotification(
            approval.userId,
            "Visitor Arrived",
            `${req.visitorName} has arrived and been logged in by security.`,
            { 
              logId: result!.id,
              approvalId: req.approvalId,
              visitorName: req.visitorName,
              action: 'arrived'
            }
          );
        }
      } catch (error) {
        console.error('Failed to send visitor notification:', error);
      }
    }
    
    return log!;
  }
);

// Updates a visitor log (to add exit time).
export const updateLog = api<UpdateVisitorLogRequest, VisitorLog>(
  { auth: true, expose: true, method: "PUT", path: "/visitors/logs/:id" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "staff" && auth.role !== "admin") {
      throw APIError.permissionDenied("Only staff can update visitor logs");
    }
    
    const updates: string[] = [];
    const values: any[] = [];
    
    if (req.exitTime !== undefined) {
      updates.push(`exit_time = $${values.length + 1}`);
      values.push(req.exitTime);
    }
    
    if (req.notes !== undefined) {
      updates.push(`notes = $${values.length + 1}`);
      values.push(req.notes);
    }
    
    if (updates.length === 0) {
      throw APIError.invalidArgument("No updates provided");
    }
    
    values.push(req.id);
    
    const query = `
      UPDATE visitor_logs 
      SET ${updates.join(', ')}
      WHERE id = $${values.length}
    `;
    
    await visitorsDB.rawExec(query, ...values);
    
    const log = await visitorsDB.queryRow<VisitorLog>`
      SELECT id, approval_id as "approvalId", visitor_name as "visitorName", 
             visitor_phone as "visitorPhone", purpose, apartment_number as "apartmentNumber",
             block, floor, entry_time as "entryTime", exit_time as "exitTime",
             logged_by as "loggedBy", notes, created_at as "createdAt"
      FROM visitor_logs 
      WHERE id = ${req.id}
    `;
    
    if (!log) {
      throw APIError.notFound("Visitor log not found");
    }
    
    // If exit time was added and this is linked to an approval, notify the resident
    if (req.exitTime && log.approvalId) {
      try {
        const approval = await visitorsDB.queryRow<{userId: string}>`
          SELECT user_id as "userId" FROM visitor_approvals WHERE id = ${log.approvalId}
        `;
        
        if (approval) {
          await sendVisitorNotification(
            approval.userId,
            "Visitor Departed",
            `${log.visitorName} has departed and been logged out by security.`,
            { 
              logId: req.id,
              approvalId: log.approvalId,
              visitorName: log.visitorName,
              action: 'departed'
            }
          );
        }
      } catch (error) {
        console.error('Failed to send visitor notification:', error);
      }
    }
    
    return log;
  }
);

// Lists visitor logs.
export const listLogs = api<void, ListVisitorLogsResponse>(
  { auth: true, expose: true, method: "GET", path: "/visitors/logs" },
  async () => {
    const auth = getAuthData()!;
    
    if (auth.role !== "staff" && auth.role !== "admin") {
      throw APIError.permissionDenied("Only staff can view visitor logs");
    }
    
    const logs = await visitorsDB.queryAll<VisitorLog>`
      SELECT id, approval_id as "approvalId", visitor_name as "visitorName", 
             visitor_phone as "visitorPhone", purpose, apartment_number as "apartmentNumber",
             block, floor, entry_time as "entryTime", exit_time as "exitTime",
             logged_by as "loggedBy", notes, created_at as "createdAt"
      FROM visitor_logs 
      ORDER BY entry_time DESC
    `;
    
    return { logs };
  }
);
