import { IMetaPagination } from "@/types/common.type";


// Base brand
export interface IBrandBase {
  name: string;
  slug: string;
  description?: string;
  status: boolean;
  logo?: string;
  banner?: string;
  priority: string;
  isDelete: boolean;
}





export interface IBrand extends IBrandBase {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface ISingleBrandResponse {
  success: boolean;
  message?: string;
  data: IBrand;
}

export interface IBrandResponse {
  success: boolean;
  data: IBrand[];
  message?: string;
  meta: IMetaPagination;
}