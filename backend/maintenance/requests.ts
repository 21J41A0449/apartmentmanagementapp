import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { maintenanceDB } from "./db";
import { authDB } from "../auth/db";
import { validateForm, commonRules, createValidationError } from "../utils/validation";
import { sendMaintenanceNotification } from "../notifications/push";

export type MaintenanceCategory = "plumbing" | "electrical" | "hvac" | "appliance" | "structural" | "other";
export type MaintenanceUrgency = "low" | "medium" | "high" | "emergency";
export type MaintenanceStatus = "pending" | "assigned" | "in_progress" | "completed" | "cancelled";

export interface CreateMaintenanceRequest {
  title: string;
  description: string;
  category: MaintenanceCategory;
  urgency: MaintenanceUrgency;
  images?: string[];
}

export interface MaintenanceRequest {
  id: number;
  userId: string;
  title: string;
  description: string;
  category: MaintenanceCategory;
  urgency: MaintenanceUrgency;
  status: MaintenanceStatus;
  assignedTo?: string;
  apartmentNumber?: string;
  block?: string;
  floor?: number;
  images: string[];
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface ListMaintenanceRequestsResponse {
  requests: MaintenanceRequest[];
}

export interface UpdateMaintenanceRequest {
  status?: MaintenanceStatus;
  assignedTo?: string;
}

export interface MaintenanceUpdate {
  id: number;
  requestId: number;
  userId: string;
  message: string;
  createdAt: Date;
}

export interface AddMaintenanceUpdateRequest {
  requestId: number;
  message: string;
}

export interface GetMaintenanceUpdatesResponse {
  updates: MaintenanceUpdate[];
}

// Validation rules for maintenance request creation
const createRequestRules = {
  title: { ...commonRules.title, maxLength: 100 },
  description: { ...commonRules.description, maxLength: 1000 },
  category: {
    required: true,
    custom: (value: string) => {
      const validCategories = ['plumbing', 'electrical', 'hvac', 'appliance', 'structural', 'other'];
      if (!validCategories.includes(value)) {
        return 'Please select a valid category';
      }
      return null;
    }
  },
  urgency: {
    required: true,
    custom: (value: string) => {
      const validUrgencies = ['low', 'medium', 'high', 'emergency'];
      if (!validUrgencies.includes(value)) {
        return 'Please select a valid urgency level';
      }
      return null;
    }
  },
  images: {
    custom: (value: string[]) => {
      if (value && value.length > 5) {
        return 'Maximum 5 images allowed per request';
      }
      return null;
    }
  }
};

// Creates a new maintenance request.
export const createRequest = api<CreateMaintenanceRequest, MaintenanceRequest>(
  { auth: true, expose: true, method: "POST", path: "/maintenance/requests" },
  async (req) => {
    const auth = getAuthData()!;
    
    // Validate input
    const errors = validateForm(req, createRequestRules);
    if (Object.keys(errors).length > 0) {
      throw APIError.invalidArgument(`Validation failed: ${Object.values(errors).join(', ')}`);
    }
    
    // Get user's apartment info
    const user = await authDB.queryRow<{apartmentNumber?: string, block?: string, floor?: number}>`
      SELECT apartment_number as "apartmentNumber", block, floor 
      FROM users 
      WHERE id = ${auth.userID}
    `;
    
    const result = await maintenanceDB.queryRow<{id: number}>`
      INSERT INTO maintenance_requests (
        user_id, title, description, category, urgency, 
        apartment_number, block, floor, images
      )
      VALUES (
        ${auth.userID}, ${req.title}, ${req.description}, ${req.category}, ${req.urgency},
        ${user?.apartmentNumber}, ${user?.block}, ${user?.floor}, ${req.images || []}
      )
      RETURNING id
    `;
    
    const request = await maintenanceDB.queryRow<MaintenanceRequest>`
      SELECT id, user_id as "userId", title, description, category, urgency, status,
             assigned_to as "assignedTo", apartment_number as "apartmentNumber", 
             block, floor, images, created_at as "createdAt", 
             updated_at as "updatedAt", completed_at as "completedAt"
      FROM maintenance_requests 
      WHERE id = ${result!.id}
    `;
    
    // Send notification to user confirming request creation
    try {
      await sendMaintenanceNotification(
        auth.userID,
        "Maintenance Request Created",
        `Your ${req.category} request "${req.title}" has been submitted and is being reviewed.`,
        { requestId: result!.id, category: req.category, urgency: req.urgency }
      );
    } catch (error) {
      console.error('Failed to send maintenance notification:', error);
    }
    
    return request!;
  }
);

// Lists maintenance requests based on user role.
export const listRequests = api<void, ListMaintenanceRequestsResponse>(
  { auth: true, expose: true, method: "GET", path: "/maintenance/requests" },
  async () => {
    const auth = getAuthData()!;
    
    let query: string;
    let params: any[];
    
    if (auth.role === "resident") {
      // Residents can only see their own requests
      query = `
        SELECT id, user_id as "userId", title, description, category, urgency, status,
               assigned_to as "assignedTo", apartment_number as "apartmentNumber", 
               block, floor, images, created_at as "createdAt", 
               updated_at as "updatedAt", completed_at as "completedAt"
        FROM maintenance_requests 
        WHERE user_id = $1
        ORDER BY created_at DESC
      `;
      params = [auth.userID];
    } else if (auth.role === "staff") {
      // Staff can see requests assigned to them
      query = `
        SELECT id, user_id as "userId", title, description, category, urgency, status,
               assigned_to as "assignedTo", apartment_number as "apartmentNumber", 
               block, floor, images, created_at as "createdAt", 
               updated_at as "updatedAt", completed_at as "completedAt"
        FROM maintenance_requests 
        WHERE assigned_to = $1 OR status = 'pending'
        ORDER BY urgency DESC, created_at DESC
      `;
      params = [auth.userID];
    } else {
      // Admins can see all requests
      query = `
        SELECT id, user_id as "userId", title, description, category, urgency, status,
               assigned_to as "assignedTo", apartment_number as "apartmentNumber", 
               block, floor, images, created_at as "createdAt", 
               updated_at as "updatedAt", completed_at as "completedAt"
        FROM maintenance_requests 
        ORDER BY urgency DESC, created_at DESC
      `;
      params = [];
    }
    
    const requests = await maintenanceDB.rawQueryAll<MaintenanceRequest>(query, ...params);
    
    return { requests };
  }
);

// Updates a maintenance request (admin/staff only).
export const updateRequest = api<UpdateMaintenanceRequest & {id: number}, MaintenanceRequest>(
  { auth: true, expose: true, method: "PUT", path: "/maintenance/requests/:id" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role === "resident") {
      throw APIError.permissionDenied("Only admin and staff can update requests");
    }
    
    // Get the current request to check for changes
    const currentRequest = await maintenanceDB.queryRow<{userId: string, status: string, assignedTo?: string}>`
      SELECT user_id as "userId", status, assigned_to as "assignedTo"
      FROM maintenance_requests 
      WHERE id = ${req.id}
    `;
    
    if (!currentRequest) {
      throw APIError.notFound("Maintenance request not found");
    }
    
    const updates: string[] = [];
    const values: any[] = [];
    
    if (req.status !== undefined) {
      updates.push(`status = $${values.length + 1}`);
      values.push(req.status);
      
      if (req.status === "completed") {
        updates.push(`completed_at = $${values.length + 1}`);
        values.push(new Date());
      }
    }
    
    if (req.assignedTo !== undefined) {
      updates.push(`assigned_to = $${values.length + 1}`);
      values.push(req.assignedTo);
      
      if (req.assignedTo && !req.status) {
        updates.push(`status = $${values.length + 1}`);
        values.push("assigned");
      }
    }
    
    updates.push(`updated_at = $${values.length + 1}`);
    values.push(new Date());
    
    values.push(req.id);
    
    const query = `
      UPDATE maintenance_requests 
      SET ${updates.join(', ')}
      WHERE id = $${values.length}
    `;
    
    await maintenanceDB.rawExec(query, ...values);
    
    const request = await maintenanceDB.queryRow<MaintenanceRequest>`
      SELECT id, user_id as "userId", title, description, category, urgency, status,
             assigned_to as "assignedTo", apartment_number as "apartmentNumber", 
             block, floor, images, created_at as "createdAt", 
             updated_at as "updatedAt", completed_at as "completedAt"
      FROM maintenance_requests 
      WHERE id = ${req.id}
    `;
    
    if (!request) {
      throw APIError.notFound("Maintenance request not found");
    }
    
    // Send notification to user about status change
    try {
      let notificationTitle = "Maintenance Request Updated";
      let notificationBody = "";
      
      if (req.status && req.status !== currentRequest.status) {
        switch (req.status) {
          case "assigned":
            notificationTitle = "Maintenance Request Assigned";
            notificationBody = `Your maintenance request "${request.title}" has been assigned to a technician.`;
            break;
          case "in_progress":
            notificationTitle = "Maintenance Work Started";
            notificationBody = `Work has started on your maintenance request "${request.title}".`;
            break;
          case "completed":
            notificationTitle = "Maintenance Request Completed";
            notificationBody = `Your maintenance request "${request.title}" has been completed.`;
            break;
          case "cancelled":
            notificationTitle = "Maintenance Request Cancelled";
            notificationBody = `Your maintenance request "${request.title}" has been cancelled.`;
            break;
        }
        
        if (notificationBody) {
          await sendMaintenanceNotification(
            currentRequest.userId,
            notificationTitle,
            notificationBody,
            { 
              requestId: req.id, 
              status: req.status,
              category: request.category,
              urgency: request.urgency
            }
          );
        }
      }
    } catch (error) {
      console.error('Failed to send maintenance notification:', error);
    }
    
    return request;
  }
);

// Adds an update to a maintenance request.
export const addUpdate = api<AddMaintenanceUpdateRequest, MaintenanceUpdate>(
  { auth: true, expose: true, method: "POST", path: "/maintenance/updates" },
  async (req) => {
    const auth = getAuthData()!;
    
    // Verify user has access to this request
    const request = await maintenanceDB.queryRow<{userId: string, assignedTo?: string, title: string}>`
      SELECT user_id as "userId", assigned_to as "assignedTo", title
      FROM maintenance_requests 
      WHERE id = ${req.requestId}
    `;
    
    if (!request) {
      throw APIError.notFound("Maintenance request not found");
    }
    
    if (auth.role === "resident" && request.userId !== auth.userID) {
      throw APIError.permissionDenied("Access denied");
    }
    
    if (auth.role === "staff" && request.assignedTo !== auth.userID) {
      throw APIError.permissionDenied("Access denied");
    }
    
    const result = await maintenanceDB.queryRow<{id: number}>`
      INSERT INTO maintenance_updates (request_id, user_id, message)
      VALUES (${req.requestId}, ${auth.userID}, ${req.message})
      RETURNING id
    `;
    
    const update = await maintenanceDB.queryRow<MaintenanceUpdate>`
      SELECT id, request_id as "requestId", user_id as "userId", message, created_at as "createdAt"
      FROM maintenance_updates 
      WHERE id = ${result!.id}
    `;
    
    // Send notification to the request owner if the update is from staff
    try {
      if (auth.role !== "resident" && request.userId !== auth.userID) {
        await sendMaintenanceNotification(
          request.userId,
          "Maintenance Update",
          `New update on your maintenance request "${request.title}": ${req.message}`,
          { 
            requestId: req.requestId,
            updateId: result!.id,
            message: req.message
          }
        );
      }
    } catch (error) {
      console.error('Failed to send maintenance notification:', error);
    }
    
    return update!;
  }
);

// Gets updates for a maintenance request.
export const getUpdates = api<{requestId: number}, GetMaintenanceUpdatesResponse>(
  { auth: true, expose: true, method: "GET", path: "/maintenance/requests/:requestId/updates" },
  async (req) => {
    const auth = getAuthData()!;
    
    // Verify user has access to this request
    const request = await maintenanceDB.queryRow<{userId: string, assignedTo?: string}>`
      SELECT user_id as "userId", assigned_to as "assignedTo"
      FROM maintenance_requests 
      WHERE id = ${req.requestId}
    `;
    
    if (!request) {
      throw APIError.notFound("Maintenance request not found");
    }
    
    if (auth.role === "resident" && request.userId !== auth.userID) {
      throw APIError.permissionDenied("Access denied");
    }
    
    if (auth.role === "staff" && request.assignedTo !== auth.userID && auth.role !== "admin") {
      throw APIError.permissionDenied("Access denied");
    }
    
    const updates = await maintenanceDB.queryAll<MaintenanceUpdate>`
      SELECT id, request_id as "requestId", user_id as "userId", message, created_at as "createdAt"
      FROM maintenance_updates 
      WHERE request_id = ${req.requestId}
      ORDER BY created_at ASC
    `;
    
    return { updates };
  }
);
