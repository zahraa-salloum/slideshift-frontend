export type Role = 'lecturer' | 'admin';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  theme: ThemePreference;
}

export interface TokenResponse {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: User;
}

export interface SignupRequest {
  full_name: string;
  email: string;
  password: string;
  accept_terms: true;
}

export interface LoginRequest {
  email: string;
  password: string;
}
