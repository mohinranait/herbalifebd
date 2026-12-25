import { IMetaPagination } from "@/types/common.type";

export interface IMedia {
  id: string;
  fileUrl: string;
  width: number;
  height: number;
  extension: string;
  size: number;
  public_id: string;
  secure_url: string;
}

export interface IMediaUploadResponse {
  success: boolean;
  payload: { file: IMedia };
}

export interface IMediaListResponse  {
  data: {medias: IMedia[] } 
  meta: IMetaPagination
}