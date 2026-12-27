import { useState } from "react";
import { Link } from "react-router-dom";
import { EditIcon, ImageOffIcon, Trash2Icon } from "lucide-react";
import { useProductStore } from "../store/useProductStore.ts";
import type { Product } from "../types/product.ts";
import { formatCurrency } from "../utils/formatCurrency.ts";

interface ProductCardProps {
  product: Product;
  isPriority?: boolean;
  onRequestDelete: (product: Product) => void;
}

function ProductCard({
  product,
  isPriority = false,
  onRequestDelete,
}: ProductCardProps) {
  const isDeleting = useProductStore(
    (state) => Number(state.deletingId) === Number(product.id)
  );
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const hasImageError = !product.image || failedUrl === product.image;
  const formattedPrice = formatCurrency(product.price);

  return (
    <article className="group card overflow-hidden border border-base-content/10 bg-base-100 shadow-md transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-xl motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <Link
        to={`/product/${product.id}`}
        className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        aria-label={`View and edit ${product.name}`}
      >
        <figure className="relative aspect-4/3 w-full overflow-hidden bg-base-200">
          {hasImageError ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-base-content/40">
              <ImageOffIcon className="size-10" aria-hidden="true" />
              <span className="text-xs font-medium">Image unavailable</span>
            </div>
          ) : (
            <img
              src={product.image}
              alt={product.name}
              width={640}
              height={480}
              loading={isPriority ? undefined : "lazy"}
              fetchPriority={isPriority ? "high" : undefined}
              onError={() => setFailedUrl(product.image)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
          )}
        </figure>
      </Link>

      <div className="card-body p-5">
        <h2 className="card-title line-clamp-1 text-lg font-semibold">
          {product.name}
        </h2>
        <p className="text-2xl font-bold text-primary tabular-nums">
          {formattedPrice}
        </p>

        <div className="card-actions mt-3 justify-end gap-2">
          <Link
            to={`/product/${product.id}`}
            className="btn btn-sm btn-info btn-outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info"
            aria-label={`Edit ${product.name}`}
          >
            <EditIcon className="size-4" aria-hidden="true" />
          </Link>

          <button
            type="button"
            className="btn btn-sm btn-error btn-outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error"
            aria-label={`Delete ${product.name}`}
            disabled={isDeleting}
            onClick={() => onRequestDelete(product)}
          >
            {isDeleting ? (
              <span
                className="loading loading-spinner loading-xs"
                aria-hidden="true"
              />
            ) : (
              <Trash2Icon className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

export default ProductCard;
