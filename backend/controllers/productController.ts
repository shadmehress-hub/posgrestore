import type { Request, Response } from "express";
import { sql } from "../config/db.ts";
import type { Product } from "../types/product.ts";
import { validateProductPayload } from "../utils/validateProductInput.ts";

function parseProductId(rawId: unknown): number | null {
  if (typeof rawId !== "string" && typeof rawId !== "number") {
    return null;
  }
  const numericId = Number(rawId);
  return Number.isInteger(numericId) && numericId > 0 ? numericId : null;
}

export const getProducts = async (_req: Request, res: Response): Promise<void> => {
  try {
    const products = (await sql`
      SELECT * FROM products
      ORDER BY created_at DESC
    `) as Product[];
    res.status(200).json({ success: true, data: products });
  } catch (err) {
    console.error("Error in getProducts:", err);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const createProduct = async (req: Request, res: Response): Promise<void> => {
  const validation = validateProductPayload(req.body);
  if (!validation.ok) {
    res.status(400).json({ success: false, message: validation.message });
    return;
  }

  const { name, price, image } = validation.data;

  try {
    const newProduct = (await sql`
      INSERT INTO products (name, price, image)
      VALUES (${name}, ${price}, ${image})
      RETURNING *
    `) as Product[];
    res.status(201).json({ success: true, data: newProduct[0] });
  } catch (err) {
    console.error("Error in createProduct:", err);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const getProduct = async (req: Request, res: Response): Promise<void> => {
  const productId = parseProductId(req.params.id);
  if (!productId) {
    res.status(400).json({ success: false, message: "Invalid product ID" });
    return;
  }

  try {
    const product = (await sql`
      SELECT * FROM products WHERE id = ${productId}
    `) as Product[];

    const foundProduct = product[0];
    if (!foundProduct) {
      res
        .status(404)
        .json({ success: false, message: "Product not found" });
      return;
    }

    res.status(200).json({ success: true, data: foundProduct });
  } catch (err) {
    console.error("Error in getProduct:", err);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const updateProduct = async (req: Request, res: Response): Promise<void> => {
  const productId = parseProductId(req.params.id);
  if (!productId) {
    res.status(400).json({ success: false, message: "Invalid product ID" });
    return;
  }

  const validation = validateProductPayload(req.body);
  if (!validation.ok) {
    res.status(400).json({ success: false, message: validation.message });
    return;
  }

  const { name, price, image } = validation.data;

  try {
    const updatedProduct = (await sql`
      UPDATE products
      SET name = ${name}, price = ${price}, image = ${image}
      WHERE id = ${productId}
      RETURNING *
    `) as Product[];

    const updated = updatedProduct[0];
    if (!updated) {
      res
        .status(404)
        .json({ success: false, message: "Product not found" });
      return;
    }

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    console.error("Error in updateProduct:", err);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const deleteProduct = async (req: Request, res: Response): Promise<void> => {
  const productId = parseProductId(req.params.id);
  if (!productId) {
    res.status(400).json({ success: false, message: "Invalid product ID" });
    return;
  }

  try {
    const deletedProduct = (await sql`
      DELETE FROM products WHERE id = ${productId}
      RETURNING *
    `) as Product[];

    const deleted = deletedProduct[0];
    if (!deleted) {
      res
        .status(404)
        .json({ success: false, message: "Product not found" });
      return;
    }

    res.status(200).json({ success: true, data: deleted });
  } catch (err) {
    console.error("Error in deleteProduct:", err);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};
