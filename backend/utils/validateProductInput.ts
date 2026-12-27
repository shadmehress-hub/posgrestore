import type { ProductRequestBody } from "../types/product.ts";

export interface ValidatedProductPayload {
  name: string;
  price: number;
  image: string;
}

export type ProductPayloadValidationResult =
  | { ok: true; data: ValidatedProductPayload }
  | { ok: false; message: string };

export function validateProductPayload(
  body: unknown
): ProductPayloadValidationResult {
  const { name, price, image } = (
    body && typeof body === "object" ? body : {}
  ) as ProductRequestBody;

  const trimmedName = typeof name === "string" ? name.trim() : "";
  const trimmedImage = typeof image === "string" ? image.trim() : "";

  if (!trimmedName || price === undefined || price === null || price === "" || !trimmedImage) {
    return { ok: false, message: "All fields are required." };
  }

  if (trimmedName.length < 2 || trimmedName.length > 255) {
    return {
      ok: false,
      message: "Product name must be between 2 and 255 characters.",
    };
  }

  const numericPrice = Number(price);
  if (
    typeof price === "boolean" ||
    !Number.isFinite(numericPrice) ||
    numericPrice <= 0 ||
    numericPrice > 99999999.99
  ) {
    return {
      ok: false,
      message: "Price must be a valid positive number up to 99,999,999.99.",
    };
  }

  if (trimmedImage.length > 255) {
    return {
      ok: false,
      message: "Image URL must be 255 characters or fewer.",
    };
  }

  try {
    const parsedUrl = new URL(trimmedImage);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return {
        ok: false,
        message: "Image URL must start with http:// or https://.",
      };
    }
  } catch {
    return {
      ok: false,
      message: "Image URL must be a valid HTTP or HTTPS URL.",
    };
  }

  return {
    ok: true,
    data: {
      name: trimmedName,
      price: numericPrice,
      image: trimmedImage,
    },
  };
}
