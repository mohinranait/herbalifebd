


export interface User {
  id: string;
  name: string;
  /** Missing for an account made with Google or Facebook */
  phone?: string | null;
  email?: string;
  role: "User" | "Admin";
  status : "Active" | "Pending"
  createdAt: string;
  updatedAt: string;
}

export interface RegisterResponse {
  success: boolean;
  message: string;
  data: User;
}

export interface AutResponse  {
  success: boolean,
  message: string;
  payload: User
}

