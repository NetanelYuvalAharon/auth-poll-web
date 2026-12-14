export interface User {
  id: string;
  name: string;
  nickname: string;
  createdAt: string;
  updatedAt: string;
}

export interface RegisterRequest {
  name: string;
  nickname: string;
  password: string;
}

export interface LoginRequest {
  name: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}
