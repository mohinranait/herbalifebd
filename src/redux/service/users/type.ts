import { IMetaPagination } from "@/types/common.type";

// Base User
export interface IUserBase {
  name: string;
  /** Missing for an account made with Google or Facebook */
  phone?: string | null;
  email?: string | null;
  status: 'Active' | "Pending" | "Banned";
  role: "Admin" | "User"
}





export interface IUser extends IUserBase {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface IUserResponse {
  success: boolean;
  data: IUser[];
  message?: string;
  meta: IMetaPagination;
}