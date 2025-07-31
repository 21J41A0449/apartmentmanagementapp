import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { announcementsDB } from "./db";
import { authDB } from "../auth/db";
import { sendAnnouncementNotification } from "../notifications/push";

export type AnnouncementType = "general" | "maintenance" | "emergency" | "event" | "notice";
export type AnnouncementPriority = "low" | "normal" | "high" | "urgent";
export type AnnouncementTargetAudience = "all" | "residents" | "staff" | "specific";

export interface CreateAnnouncementRequest {
  title: string;
  content: string;
  type: AnnouncementType;
  priority?: AnnouncementPriority;
  targetAudience?: AnnouncementTargetAudience;
  targetBlocks?: string[];
  targetFloors?: number[];
  expiresAt?: Date;
}

export interface Announcement {
  id: number;
  title: string;
  content: string;
  type: AnnouncementType;
  priority: AnnouncementPriority;
  targetAudience: AnnouncementTargetAudience;
  targetBlocks: string[];
  targetFloors: number[];
  createdBy: string;
  isActive: boolean;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListAnnouncementsResponse {
  announcements: Announcement[];
}

export interface UpdateAnnouncementRequest {
  id: number;
  title?: string;
  content?: string;
  type?: AnnouncementType;
  priority?: AnnouncementPriority;
  targetAudience?: AnnouncementTargetAudience;
  targetBlocks?: string[];
  targetFloors?: number[];
  isActive?: boolean;
  expiresAt?: Date;
}

// Creates a new announcement (admin only).
export const createAnnouncement = api<CreateAnnouncementRequest, Announcement>(
  { auth: true, expose: true, method: "POST", path: "/announcements" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin") {
      throw APIError.permissionDenied("Only admins can create announcements");
    }
    
    const result = await announcementsDB.queryRow<{id: number}>`
      INSERT INTO announcements (
        title, content, type, priority, target_audience, target_blocks, target_floors,
        created_by, expires_at
      )
      VALUES (
        ${req.title}, ${req.content}, ${req.type}, ${req.priority || "normal"}, 
        ${req.targetAudience || "all"}, ${req.targetBlocks || []}, ${req.targetFloors || []},
        ${auth.userID}, ${req.expiresAt}
      )
      RETURNING id
    `;
    
    const announcement = await announcementsDB.queryRow<Announcement>`
      SELECT id, title, content, type, priority, target_audience as "targetAudience",
             target_blocks as "targetBlocks", target_floors as "targetFloors",
             created_by as "createdBy", is_active as "isActive", expires_at as "expiresAt",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM announcements 
      WHERE id = ${result!.id}
    `;
    
    // Send notifications to target users
    try {
      const targetUserIds = await getTargetUserIds(announcement!);
      if (targetUserIds.length > 0) {
        await sendAnnouncementNotification(
          targetUserIds,
          req.title,
          req.content,
          { 
            announcementId: result!.id,
            type: req.type,
            priority: req.priority || "normal"
          }
        );
      }
    } catch (error) {
      console.error('Failed to send announcement notifications:', error);
    }
    
    return announcement!;
  }
);

// Helper function to get target user IDs based on announcement criteria
async function getTargetUserIds(announcement: Announcement): Promise<string[]> {
  let query: string;
  let params: any[];
  
  if (announcement.targetAudience === 'all') {
    query = `SELECT id FROM users`;
    params = [];
  } else if (announcement.targetAudience === 'residents') {
    query = `SELECT id FROM users WHERE role = 'resident'`;
    params = [];
  } else if (announcement.targetAudience === 'staff') {
    query = `SELECT id FROM users WHERE role IN ('staff', 'admin')`;
    params = [];
  } else if (announcement.targetAudience === 'specific') {
    const conditions: string[] = [];
    params = [];
    
    if (announcement.targetBlocks.length > 0) {
      conditions.push(`block = ANY($${params.length + 1})`);
      params.push(announcement.targetBlocks);
    }
    
    if (announcement.targetFloors.length > 0) {
      conditions.push(`floor = ANY($${params.length + 1})`);
      params.push(announcement.targetFloors);
    }
    
    if (conditions.length === 0) {
      // If no specific criteria, target all residents
      query = `SELECT id FROM users WHERE role = 'resident'`;
    } else {
      query = `SELECT id FROM users WHERE ${conditions.join(' OR ')}`;
    }
  } else {
    return [];
  }
  
  const users = await authDB.rawQueryAll<{id: string}>(query, ...params);
  return users.map(u => u.id);
}

// Lists announcements visible to the current user.
export const listAnnouncements = api<void, ListAnnouncementsResponse>(
  { auth: true, expose: true, method: "GET", path: "/announcements" },
  async () => {
    const auth = getAuthData()!;
    
    // Get user's apartment info for filtering
    const user = await authDB.queryRow<{block?: string, floor?: number}>`
      SELECT block, floor FROM users WHERE id = ${auth.userID}
    `;
    
    let query: string;
    let params: any[];
    
    if (auth.role === "admin") {
      // Admins see all announcements
      query = `
        SELECT id, title, content, type, priority, target_audience as "targetAudience",
               target_blocks as "targetBlocks", target_floors as "targetFloors",
               created_by as "createdBy", is_active as "isActive", expires_at as "expiresAt",
               created_at as "createdAt", updated_at as "updatedAt"
        FROM announcements 
        WHERE is_active = true AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY priority DESC, created_at DESC
      `;
      params = [];
    } else {
      // Filter announcements based on target audience and user's location
      query = `
        SELECT id, title, content, type, priority, target_audience as "targetAudience",
               target_blocks as "targetBlocks", target_floors as "targetFloors",
               created_by as "createdBy", is_active as "isActive", expires_at as "expiresAt",
               created_at as "createdAt", updated_at as "updatedAt"
        FROM announcements 
        WHERE is_active = true 
          AND (expires_at IS NULL OR expires_at > NOW())
          AND (
            target_audience = 'all' 
            OR target_audience = $1
            OR (
              target_audience = 'specific' 
              AND (
                $2 = ANY(target_blocks) 
                OR $3 = ANY(target_floors)
                OR (target_blocks = '{}' AND target_floors = '{}')
              )
            )
          )
        ORDER BY priority DESC, created_at DESC
      `;
      params = [auth.role === "resident" ? "residents" : "staff", user?.block || "", user?.floor || 0];
    }
    
    const announcements = await announcementsDB.rawQueryAll<Announcement>(query, ...params);
    
    return { announcements };
  }
);

// Updates an announcement (admin only).
export const updateAnnouncement = api<UpdateAnnouncementRequest, Announcement>(
  { auth: true, expose: true, method: "PUT", path: "/announcements/:id" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin") {
      throw APIError.permissionDenied("Only admins can update announcements");
    }
    
    const updates: string[] = [];
    const values: any[] = [];
    
    if (req.title !== undefined) {
      updates.push(`title = $${values.length + 1}`);
      values.push(req.title);
    }
    if (req.content !== undefined) {
      updates.push(`content = $${values.length + 1}`);
      values.push(req.content);
    }
    if (req.type !== undefined) {
      updates.push(`type = $${values.length + 1}`);
      values.push(req.type);
    }
    if (req.priority !== undefined) {
      updates.push(`priority = $${values.length + 1}`);
      values.push(req.priority);
    }
    if (req.targetAudience !== undefined) {
      updates.push(`target_audience = $${values.length + 1}`);
      values.push(req.targetAudience);
    }
    if (req.targetBlocks !== undefined) {
      updates.push(`target_blocks = $${values.length + 1}`);
      values.push(req.targetBlocks);
    }
    if (req.targetFloors !== undefined) {
      updates.push(`target_floors = $${values.length + 1}`);
      values.push(req.targetFloors);
    }
    if (req.isActive !== undefined) {
      updates.push(`is_active = $${values.length + 1}`);
      values.push(req.isActive);
    }
    if (req.expiresAt !== undefined) {
      updates.push(`expires_at = $${values.length + 1}`);
      values.push(req.expiresAt);
    }
    
    updates.push(`updated_at = $${values.length + 1}`);
    values.push(new Date());
    
    values.push(req.id);
    
    const query = `
      UPDATE announcements 
      SET ${updates.join(', ')}
      WHERE id = $${values.length}
    `;
    
    await announcementsDB.rawExec(query, ...values);
    
    const announcement = await announcementsDB.queryRow<Announcement>`
      SELECT id, title, content, type, priority, target_audience as "targetAudience",
             target_blocks as "targetBlocks", target_floors as "targetFloors",
             created_by as "createdBy", is_active as "isActive", expires_at as "expiresAt",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM announcements 
      WHERE id = ${req.id}
    `;
    
    if (!announcement) {
      throw APIError.notFound("Announcement not found");
    }
    
    return announcement;
  }
);

// Deletes an announcement (admin only).
export const deleteAnnouncement = api<{id: number}, void>(
  { auth: true, expose: true, method: "DELETE", path: "/announcements/:id" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin") {
      throw APIError.permissionDenied("Only admins can delete announcements");
    }
    
    await announcementsDB.exec`
      DELETE FROM announcements WHERE id = ${req.id}
    `;
  }
);
