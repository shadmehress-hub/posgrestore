import type {
  ProductField,
  ProductFormData,
  ProductValidationErrors,
} from "../types/product.ts";

const PRODUCT_FIELDS: readonly ProductField[] = ["name", "price", "image"];

export function validateProductField(field: ProductField, rawValue: unknown): string {
  const value =
    typeof rawValue === "string"
      ? rawValue.trim()
      : String(rawValue ?? "").trim();

  if (field === "name") {
    if (!value) return "Please enter a product name.";
    if (value.length < 2) return "Product name must be at least 2 characters.";
    if (value.length > 255) return "Product name must be 255 characters or fewer.";
    return "";
  }

  if (field === "price") {
    if (!value) return "Please enter a price.";
    const numericPrice = Number(value);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return "Enter a valid price greater than 0.";
    }
    if (numericPrice > 99999999.99) {
      return "Price cannot exceed 99,999,999.99.";
    }
    return "";
  }

  if (field === "image") {
    if (!value) return "Please enter an image URL.";
    if (value.length > 255) return "Image URL must be 255 characters or fewer.";
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return "Image URL must start with http:// or https://.";
      }
      return "";
    } catch {
      return "Enter a valid URL (for example, https://example.com/photo.jpg).";
    }
  }

  return "";
}

export function validateProductForm(formData: ProductFormData): ProductValidationErrors {
  const errors: ProductValidationErrors = {};
  for (const field of PRODUCT_FIELDS) {
    const message = validateProductField(field, formData[field]);
    if (message) errors[field] = message;
  }
  return errors;
}
