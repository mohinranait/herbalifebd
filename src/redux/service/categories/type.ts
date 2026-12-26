import { IMetaPagination } from "@/types/common.type";


export interface IBaseCategory {
  name: string;
  slug: string;
  parentId?: string;
  description?: string;
  thumbnail?:string;
  banner?: string; 
  status: boolean;
  priority?: number;
  level: number;
  path : string[]
}


export interface ICategory extends IBaseCategory {
  id: string;
  totalProducts: number;
  isDelete?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ICategoryResponse {
  success: boolean;
  message?: string;
  data: ICategory;
}

export interface ICategoryOrderResponse {
  success: boolean;
  message?: string;
  data: { id: string; priority: number }[];
}

export interface ICategoryListResponse {
  data: ICategory[]
  meta: IMetaPagination;
}