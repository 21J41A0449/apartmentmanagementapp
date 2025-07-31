import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { complaintsDB } from "./db";
import { authDB } from "../auth/db";

export type ComplaintCategory = "maintenance" | "noise" | "parking" | "security" | "cleanliness" | "amenities" | "management" | "other";
export type ComplaintPriority = "low" | "medium" | "high";
export type ComplaintStatus = "open" | "in_progress" | "resolved" | "closed";

export interface CreateComplaintRequest {
  title: string;
  description: string;
  category: ComplaintCategory;
  priority?: ComplaintPriority;
  isAnonymous?: boolean;
}

export interface Complaint {
  id: number;
  userId?: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  isAnonymous: boolean;
  apartmentNumber?: string;
  block?: string;
  floor?: number;
  adminResponse?: string;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListComplaintsResponse {
  complaints: Complaint[];
}

export interface UpdateComplaintRequest {
  id: number;
  status?: ComplaintStatus;
  adminResponse?: string;
}

// Creates a new complaint.
export const createComplaint = api<CreateComplaintRequest, Complaint>(
  { auth: true, expose: true, method: "POST", path: "/complaints" },
  async (req) => {
    const auth = getAuthData()!;
    
    let userId: string | null = null;
    let apartmentNumber: string | null = null;
    let block: string | null = null;
    let floor: number | null = null;
    
    if (!req.isAnonymous) {
      userId = auth.userID;
      
      // Get user's apartment info
      const user = await authDB.queryRow<{apartmentNumber?: string, block?: string, floor?: number}>`
        SELECT apartment_number as "apartmentNumber", block, floor 
        FROM users 
        WHERE id = ${auth.userID}
      `;
      
      apartmentNumber = user?.apartmentNumber || null;
      block = user?.block || null;
      floor = user?.floor || null;
    }
    
    const result = await complaintsDB.queryRow<{id: number}>`
      INSERT INTO complaints (
        user_id, title, description, category, priority, is_anonymous,
        apartment_number, block, floor
      )
      VALUES (
        ${userId}, ${req.title}, ${req.description}, ${req.category}, 
        ${req.priority || "medium"}, ${req.isAnonymous || false},
        ${apartmentNumber}, ${block}, ${floor}
      )
      RETURNING id
    `;
    
    const complaint = await complaintsDB.queryRow<Complaint>`
      SELECT id, user_id as "userId", title, description, category, priority, status,
             is_anonymous as "isAnonymous", apartment_number as "apartmentNumber",
             block, floor, admin_response as "adminResponse", resolved_at as "resolvedAt",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM complaints 
      WHERE id = ${result!.id}
    `;
    
    return complaint!;
  }
);

// Lists complaints based on user role.
export const listComplaints = api<void, ListComplaintsResponse>(
  { auth: true, expose: true, method: "GET", path: "/complaints" },
  async () => {
    const auth = getAuthData()!;
    
    let query: string;
    let params: any[];
    
    if (auth.role === "resident") {
      // Residents can only see their own non-anonymous complaints
      query = `
        SELECT id, user_id as "userId", title, description, category, priority, status,
               is_anonymous as "isAnonymous", apartment_number as "apartmentNumber",
               block, floor, admin_response as "adminResponse", resolved_at as "resolvedAt",
               created_at as "createdAt", updated_at as "updatedAt"
        FROM complaints 
        WHERE user_id = $1 AND is_anonymous = false
        ORDER BY created_at DESC
      `;
      params = [auth.userID];
    } else {
      // Admins and staff can see all complaints
      query = `
        SELECT id, user_id as "userId", title, description, category, priority, status,
               is_anonymous as "isAnonymous", apartment_number as "apartmentNumber",
               block, floor, admin_response as "adminResponse", resolved_at as "resolvedAt",
               created_at as "createdAt", updated_at as "updatedAt"
        FROM complaints 
        ORDER BY priority DESC, created_at DESC
      `;
      params = [];
    }
    
    const complaints = await complaintsDB.rawQueryAll<Complaint>(query, ...params);
    
    return { complaints };
  }
);

// Updates a complaint (admin only).
export const updateComplaint = api<UpdateComplaintRequest, Complaint>(
  { auth: true, expose: true, method: "PUT", path: "/complaints/:id" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin") {
      throw APIError.permissionDenied("Only admins can update complaints");
    }
    
    const updates: string[] = [];
    const values: any[] = [];
    
    if (req.status !== undefined) {
      updates.push(`status = $${values.length + 1}`);
      values.push(req.status);
      
      if (req.status === "resolved" || req.status === "closed") {
        updates.push(`resolved_at = $${values.length + 1}`);
        values.push(new Date());
      }
    }
    
    if (req.adminResponse !== undefined) {
      updates.push(`admin_response = $${values.length + 1}`);
      values.push(req.adminResponse);
    }
    
    updates.push(`updated_at = $${values.length + 1}`);
    values.push(new Date());
    
    values.push(req.id);
    
    const query = `
      UPDATE complaints 
      SET ${updates.join(', ')}
      WHERE id = $${values.length}
    `;
    
    await complaintsDB.rawExec(query, ...values);
    
    const complaint = await complaintsDB.queryRow<Complaint>`
      SELECT id, user_id as "userId", title, description, category, priority, status,
             is_anonymous as "isAnonymous", apartment_number as "apartmentNumber",
             block, floor, admin_response as "adminResponse", resolved_at as "resolvedAt",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM complaints 
      WHERE id = ${req.id}
    `;
    
    if (!complaint) {
      throw APIError.notFound("Complaint not found");
    }
    
    return complaint;
  }
);
