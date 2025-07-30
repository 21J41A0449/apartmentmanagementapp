import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { emergencyDB } from "./db";

export type EmergencyCategory = "hospital" | "police" | "fire" | "ambulance" | "utility" | "maintenance" | "security" | "other";

export interface CreateEmergencyContactRequest {
  name: string;
  category: EmergencyCategory;
  phone: string;
  address?: string;
  description?: string;
  is24x7?: boolean;
  operatingHours?: string;
  priority?: number;
}

export interface EmergencyContact {
  id: number;
  name: string;
  category: EmergencyCategory;
  phone: string;
  address?: string;
  description?: string;
  isActive: boolean;
  is24x7: boolean;
  operatingHours?: string;
  priority: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListEmergencyContactsResponse {
  contacts: EmergencyContact[];
}

export interface UpdateEmergencyContactRequest {
  id: number;
  name?: string;
  category?: EmergencyCategory;
  phone?: string;
  address?: string;
  description?: string;
  isActive?: boolean;
  is24x7?: boolean;
  operatingHours?: string;
  priority?: number;
}

// Creates a new emergency contact (admin only).
export const createContact = api<CreateEmergencyContactRequest, EmergencyContact>(
  { auth: true, expose: true, method: "POST", path: "/emergency/contacts" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin") {
      throw APIError.permissionDenied("Only admins can create emergency contacts");
    }
    
    const result = await emergencyDB.queryRow<{id: number}>`
      INSERT INTO emergency_contacts (
        name, category, phone, address, description, is_24x7, operating_hours, priority
      )
      VALUES (
        ${req.name}, ${req.category}, ${req.phone}, ${req.address}, ${req.description},
        ${req.is24x7 || false}, ${req.operatingHours}, ${req.priority || 1}
      )
      RETURNING id
    `;
    
    const contact = await emergencyDB.queryRow<EmergencyContact>`
      SELECT id, name, category, phone, address, description, is_active as "isActive",
             is_24x7 as "is24x7", operating_hours as "operatingHours", priority,
             created_at as "createdAt", updated_at as "updatedAt"
      FROM emergency_contacts 
      WHERE id = ${result!.id}
    `;
    
    return contact!;
  }
);

// Lists all active emergency contacts.
export const listContacts = api<void, ListEmergencyContactsResponse>(
  { auth: true, expose: true, method: "GET", path: "/emergency/contacts" },
  async () => {
    const contacts = await emergencyDB.queryAll<EmergencyContact>`
      SELECT id, name, category, phone, address, description, is_active as "isActive",
             is_24x7 as "is24x7", operating_hours as "operatingHours", priority,
             created_at as "createdAt", updated_at as "updatedAt"
      FROM emergency_contacts 
      WHERE is_active = true
      ORDER BY priority ASC, category ASC, name ASC
    `;
    
    return { contacts };
  }
);

// Updates an emergency contact (admin only).
export const updateContact = api<UpdateEmergencyContactRequest, EmergencyContact>(
  { auth: true, expose: true, method: "PUT", path: "/emergency/contacts/:id" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin") {
      throw APIError.permissionDenied("Only admins can update emergency contacts");
    }
    
    const updates: string[] = [];
    const values: any[] = [];
    
    if (req.name !== undefined) {
      updates.push(`name = $${values.length + 1}`);
      values.push(req.name);
    }
    if (req.category !== undefined) {
      updates.push(`category = $${values.length + 1}`);
      values.push(req.category);
    }
    if (req.phone !== undefined) {
      updates.push(`phone = $${values.length + 1}`);
      values.push(req.phone);
    }
    if (req.address !== undefined) {
      updates.push(`address = $${values.length + 1}`);
      values.push(req.address);
    }
    if (req.description !== undefined) {
      updates.push(`description = $${values.length + 1}`);
      values.push(req.description);
    }
    if (req.isActive !== undefined) {
      updates.push(`is_active = $${values.length + 1}`);
      values.push(req.isActive);
    }
    if (req.is24x7 !== undefined) {
      updates.push(`is_24x7 = $${values.length + 1}`);
      values.push(req.is24x7);
    }
    if (req.operatingHours !== undefined) {
      updates.push(`operating_hours = $${values.length + 1}`);
      values.push(req.operatingHours);
    }
    if (req.priority !== undefined) {
      updates.push(`priority = $${values.length + 1}`);
      values.push(req.priority);
    }
    
    updates.push(`updated_at = $${values.length + 1}`);
    values.push(new Date());
    
    values.push(req.id);
    
    const query = `
      UPDATE emergency_contacts 
      SET ${updates.join(', ')}
      WHERE id = $${values.length}
    `;
    
    await emergencyDB.rawExec(query, ...values);
    
    const contact = await emergencyDB.queryRow<EmergencyContact>`
      SELECT id, name, category, phone, address, description, is_active as "isActive",
             is_24x7 as "is24x7", operating_hours as "operatingHours", priority,
             created_at as "createdAt", updated_at as "updatedAt"
      FROM emergency_contacts 
      WHERE id = ${req.id}
    `;
    
    if (!contact) {
      throw APIError.notFound("Emergency contact not found");
    }
    
    return contact;
  }
);

// Deletes an emergency contact (admin only).
export const deleteContact = api<{id: number}, void>(
  { auth: true, expose: true, method: "DELETE", path: "/emergency/contacts/:id" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin") {
      throw APIError.permissionDenied("Only admins can delete emergency contacts");
    }
    
    await emergencyDB.exec`
      DELETE FROM emergency_contacts WHERE id = ${req.id}
    `;
  }
);
