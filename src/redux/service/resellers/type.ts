export interface IReseller {
  id: string;
  name: string;
  phone?: string | null;
  address?: string | null;
  note?: string | null;
  /** How many products are sourced from this reseller */
  totalProducts?: number;
  createdAt: string;
  updatedAt: string;
}

export interface IResellerListResponse {
  success: boolean;
  data: IReseller[];
}
