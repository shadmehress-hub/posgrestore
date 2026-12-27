export interface Product {
  id: number;
  name: string;
  image: string;
  price: string | number;
  created_at?: string;
}

export interface ProductFormData {
  name: string;
  price: string;
  image: string;
}

export type ProductField = keyof ProductFormData;

export type ProductValidationErrors = Partial<Record<ProductField, string>>;

export type ProductMutationResult =
  | { success: true; data: Product }
  | { success: false; message: string };
