import { create } from "zustand";
import axios from "axios";
import toast from "react-hot-toast";
import type {
  Product,
  ProductFormData,
  ProductMutationResult,
} from "../types/product.ts";

const BASE_URL: string = import.meta.env.VITE_API_URL || "";

const INITIAL_FORM_DATA: ProductFormData = {
  name: "",
  price: "",
  image: "",
};

interface ApiErrorPayload {
  message?: string;
  error?: string;
}

interface ApiDataResponse<T> {
  success: boolean;
  data: T;
}

function getErrorMessage(error: unknown, fallbackMessage: string): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    if (error.response?.status === 429) {
      return "Rate limit exceeded. Please wait a few seconds and try again.";
    }
    return (
      error.response?.data?.message ||
      error.response?.data?.error ||
      fallbackMessage
    );
  }
  return fallbackMessage;
}

export interface ProductStoreState {
  products: Product[];
  currentProduct: Product | null;
  formData: ProductFormData;
  loading: boolean;
  isSubmitting: boolean;
  deletingId: number | string | null;
  error: string | null;
  setFormData: (formData: ProductFormData) => void;
  resetForm: () => void;
  fetchProducts: () => Promise<void>;
  addProduct: () => Promise<ProductMutationResult>;
  deleteProduct: (id: number | string) => Promise<boolean>;
  fetchProduct: (id: number | string) => Promise<void>;
  updateProduct: (id: number | string) => Promise<ProductMutationResult>;
}

export const useProductStore = create<ProductStoreState>((set, get) => ({
  products: [],
  currentProduct: null,
  formData: { ...INITIAL_FORM_DATA },
  loading: false,
  isSubmitting: false,
  deletingId: null,
  error: null,

  setFormData: (formData) => set({ formData }),
  resetForm: () =>
    set({
      formData: { ...INITIAL_FORM_DATA },
      currentProduct: null,
      error: null,
    }),

  fetchProducts: async () => {
    set({ loading: true, error: null });
    try {
      const response = await axios.get<ApiDataResponse<Product[]>>(
        `${BASE_URL}/api/products`
      );
      set({ products: response.data.data ?? [], error: null });
    } catch (error) {
      const message = getErrorMessage(error, "Failed to fetch products.");
      set({ error: message, products: [] });
    } finally {
      set({ loading: false });
    }
  },

  addProduct: async () => {
    const { formData } = get();
    set({ isSubmitting: true });
    try {
      const payload = {
        name: formData.name.trim(),
        price: Number(formData.price),
        image: formData.image.trim(),
      };
      const response = await axios.post<ApiDataResponse<Product>>(
        `${BASE_URL}/api/products`,
        payload
      );
      const createdProduct = response.data.data;

      set((state) => ({
        products: [createdProduct, ...state.products],
        formData: { ...INITIAL_FORM_DATA },
      }));
      toast.success("Product added successfully");
      return { success: true, data: createdProduct };
    } catch (error) {
      const message = getErrorMessage(error, "Failed to add product.");
      toast.error(message);
      return { success: false, message };
    } finally {
      set({ isSubmitting: false });
    }
  },

  deleteProduct: async (id) => {
    set({ deletingId: id });
    try {
      await axios.delete(`${BASE_URL}/api/products/${id}`);
      const numericId = Number(id);
      set((state) => ({
        products: state.products.filter(
          (product) => Number(product.id) !== numericId
        ),
        currentProduct:
          Number(state.currentProduct?.id) === numericId
            ? null
            : state.currentProduct,
      }));
      toast.success("Product deleted successfully");
      return true;
    } catch (error) {
      const message = getErrorMessage(error, "Failed to delete product.");
      toast.error(message);
      return false;
    } finally {
      set({ deletingId: null });
    }
  },

  fetchProduct: async (id) => {
    set({ loading: true, error: null });
    try {
      const response = await axios.get<ApiDataResponse<Product>>(
        `${BASE_URL}/api/products/${id}`
      );
      const product = response.data.data;
      set({
        currentProduct: product,
        formData: {
          name: product.name ?? "",
          price: product.price !== undefined ? String(product.price) : "",
          image: product.image ?? "",
        },
        error: null,
      });
    } catch (error) {
      const message = getErrorMessage(error, "Failed to load product details.");
      set({ error: message, currentProduct: null });
      toast.error(message);
    } finally {
      set({ loading: false });
    }
  },

  updateProduct: async (id) => {
    const { formData } = get();
    set({ isSubmitting: true });
    try {
      const payload = {
        name: formData.name.trim(),
        price: Number(formData.price),
        image: formData.image.trim(),
      };
      const response = await axios.put<ApiDataResponse<Product>>(
        `${BASE_URL}/api/products/${id}`,
        payload
      );
      const updatedProduct = response.data.data;
      const numericId = Number(id);

      set((state) => ({
        currentProduct: updatedProduct,
        formData: {
          name: updatedProduct.name ?? "",
          price:
            updatedProduct.price !== undefined
              ? String(updatedProduct.price)
              : "",
          image: updatedProduct.image ?? "",
        },
        products: state.products.map((product) =>
          Number(product.id) === numericId ? updatedProduct : product
        ),
      }));
      toast.success("Product updated successfully");
      return { success: true, data: updatedProduct };
    } catch (error) {
      const message = getErrorMessage(error, "Failed to update product.");
      toast.error(message);
      return { success: false, message };
    } finally {
      set({ isSubmitting: false });
    }
  },
}));
