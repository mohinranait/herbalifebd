
import {  baseApi } from "..";
import { IMediaListResponse, IMediaUploadResponse } from "./type";

export const mediaApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMedias: builder.query<IMediaListResponse, string>({
      query: (params) => `/admin/media?${params}`,
      providesTags: ['media'],
    }),


    createMedia: builder.mutation<IMediaUploadResponse, FormData>({
      query: (newBrand) => ({
        url: '/admin/media',
        method: 'POST',
        body: newBrand,
      }),
      invalidatesTags: ['media'],
    }),


    // updateBrand: builder.mutation({
    //   query: ({ id, ...updatedBrand }) => ({
    //     url: `/admin/brands/${id}`,
    //     method: 'PATCH',
    //     body: updatedBrand,
    //   }),
    //   invalidatesTags: ['Brands'],
    // }),


    /** Answers 409 with `usedIn` when the image is still shown somewhere, unless `force` is set. */
    deleteMedia: builder.mutation<{ success: boolean }, { id: string; force?: boolean }>({
      query: ({ id, force }) => ({
        url: `/admin/media/${id}${force ? '?force=true' : ''}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['media'],
    }),
  })
})


export const { useGetMediasQuery , useCreateMediaMutation, useDeleteMediaMutation  } = mediaApi;