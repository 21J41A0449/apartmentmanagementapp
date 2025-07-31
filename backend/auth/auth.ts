import { createClerkClient, verifyToken } from "@clerk/backend";
import { Header, Cookie, APIError, Gateway } from "encore.dev/api";
import { authHandler } from "encore.dev/auth";
import { secret } from "encore.dev/config";
import { authDB } from "./db";

const clerkSecretKey = secret("ClerkSecretKey");
const clerkClient = createClerkClient({ secretKey: clerkSecretKey() });

interface AuthParams {
  authorization?: Header<"Authorization">;
  session?: Cookie<"session">;
}

export interface AuthData {
  userID: string;
  imageUrl: string;
  email: string | null;
  role: "resident" | "admin" | "staff";
}

// Configure the authorized parties.
// TODO: Configure this for your own domain when deploying to production.
const AUTHORIZED_PARTIES = [
  "https://*.lp.dev",
];

const auth = authHandler<AuthParams, AuthData>(
  async (data) => {
    // Resolve the authenticated user from the authorization header or session cookie.
    const token = data.authorization?.replace("Bearer ", "") ?? data.session?.value;
    if (!token) {
      throw APIError.unauthenticated("missing token");
    }

    try {
      const verifiedToken = await clerkClient.verifyToken(token, {
        authorizedParties: AUTHORIZED_PARTIES,
        secretKey: clerkSecretKey(),
      });

      const user = await clerkClient.users.getUser(verifiedToken.sub);
      
      // Check if user exists in our database
      let dbUser = await authDB.queryRow<{role: string}>`
        SELECT role FROM users WHERE id = ${user.id}
      `;
      
      // If user doesn't exist, create them with default role
      if (!dbUser) {
        const defaultRole = user.publicMetadata?.role as "resident" | "admin" | "staff" || "resident";
        await authDB.exec`
          INSERT INTO users (id, email, name, role, image_url, created_at, updated_at)
          VALUES (${user.id}, ${user.emailAddresses[0]?.emailAddress}, ${user.firstName || user.emailAddresses[0]?.emailAddress?.split('@')[0] || 'User'}, ${defaultRole}, ${user.imageUrl}, NOW(), NOW())
          ON CONFLICT (id) DO UPDATE SET
            email = EXCLUDED.email,
            name = EXCLUDED.name,
            image_url = EXCLUDED.image_url,
            updated_at = NOW()
        `;
        dbUser = { role: defaultRole };
      }
      
      return {
        userID: user.id,
        imageUrl: user.imageUrl,
        email: user.emailAddresses[0]?.emailAddress ?? null,
        role: dbUser.role as "resident" | "admin" | "staff",
      };
    } catch (err) {
      throw APIError.unauthenticated("invalid token", err);
    }
  }
);

// Configure the API gateway to use the auth handler.
export const gw = new Gateway({ authHandler: auth });
