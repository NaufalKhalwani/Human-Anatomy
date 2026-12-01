export interface AuthUser {
  id: number;
  name: string;
  email: string;
  preferred_language: string;
  created_at?: string;
  updated_at?: string;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}

export type AuthStatus = "idle" | "restoring" | "authenticated" | "unauthenticated";
