export interface Product {
  id: number;
  name: string;
  image: string;
  price: string | number;
  created_at: string | Date;
}

export interface ProductRequestBody {
  name?: unknown;
  price?: unknown;
  image?: unknown;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
