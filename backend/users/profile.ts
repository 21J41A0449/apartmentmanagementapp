import { api } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { authDB } from "../auth/db";

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: "resident" | "admin" | "staff";
  apartmentNumber?: string;
  block?: string;
  floor?: number;
  imageUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateProfileRequest {
  name?: string;
  phone?: string;
  apartmentNumber?: string;
  block?: string;
  floor?: number;
}

// Gets the current user's profile.
export const getProfile = api<void, UserProfile>(
  { auth: true, expose: true, method: "GET", path: "/users/profile" },
  async () => {
    const auth = getAuthData()!;
    
    const user = await authDB.queryRow<UserProfile>`
      SELECT id, email, name, phone, role, apartment_number as "apartmentNumber", 
             block, floor, image_url as "imageUrl", created_at as "createdAt", 
             updated_at as "updatedAt"
      FROM users 
      WHERE id = ${auth.userID}
    `;
    
    if (!user) {
      // Create user if doesn't exist (fallback)
      await authDB.exec`
        INSERT INTO users (id, email, name, role, image_url, created_at, updated_at)
        VALUES (${auth.userID}, ${auth.email}, ${auth.email?.split('@')[0] || 'User'}, ${auth.role}, ${auth.imageUrl}, NOW(), NOW())
      `;
      
      return {
        id: auth.userID,
        email: auth.email || '',
        name: auth.email?.split('@')[0] || 'User',
        role: auth.role,
        imageUrl: auth.imageUrl,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }
    
    return user;
  }
);

// Updates the current user's profile.
export const updateProfile = api<UpdateProfileRequest, UserProfile>(
  { auth: true, expose: true, method: "PUT", path: "/users/profile" },
  async (req) => {
    const auth = getAuthData()!;
    
    const updates: string[] = [];
    const values: any[] = [];
    
    if (req.name !== undefined) {
      updates.push(`name = $${values.length + 1}`);
      values.push(req.name);
    }
    if (req.phone !== undefined) {
      updates.push(`phone = $${values.length + 1}`);
      values.push(req.phone);
    }
    if (req.apartmentNumber !== undefined) {
      updates.push(`apartment_number = $${values.length + 1}`);
      values.push(req.apartmentNumber);
    }
    if (req.block !== undefined) {
      updates.push(`block = $${values.length + 1}`);
      values.push(req.block);
    }
    if (req.floor !== undefined) {
      updates.push(`floor = $${values.length + 1}`);
      values.push(req.floor);
    }
    
    updates.push(`updated_at = $${values.length + 1}`);
    values.push(new Date());
    
    values.push(auth.userID);
    
    const query = `
      UPDATE users 
      SET ${updates.join(', ')}
      WHERE id = $${values.length}
    `;
    
    await authDB.rawExec(query, ...values);
    
    const updatedUser = await authDB.queryRow<UserProfile>`
      SELECT id, email, name, phone, role, apartment_number as "apartmentNumber", 
             block, floor, image_url as "imageUrl", created_at as "createdAt", 
             updated_at as "updatedAt"
      FROM users 
      WHERE id = ${auth.userID}
    `;
    
    return updatedUser!;
  }
);
