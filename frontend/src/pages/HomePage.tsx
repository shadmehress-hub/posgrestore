import {
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  AlertCircleIcon,
  PackageIcon,
  PlusCircleIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react";
import { useProductStore } from "../store/useProductStore.ts";
import type { Product } from "../types/product.ts";
import ProductCard from "../components/ProductCard.tsx";
import AddProductModal from "../components/AddProductModal.tsx";

function supportsNativeClosedBy(): boolean {
  return (
    typeof HTMLDialogElement !== "undefined" &&
    "closedBy" in HTMLDialogElement.prototype
  );
}

function HomePage() {
  const products = useProductStore((state) => state.products);
  const loading = useProductStore((state) => state.loading);
  const error = useProductStore((state) => state.error);
  const deletingId = useProductStore((state) => state.deletingId);
  const fetchProducts = useProductStore((state) => state.fetchProducts);
  const resetForm = useProductStore((state) => state.resetForm);
  const deleteProduct = useProductStore((state) => state.deleteProduct);

  const addModalRef = useRef<HTMLDialogElement | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);
  const deleteBoxRef = useRef<HTMLDivElement | null>(null);
  const pressedOutsideDeleteRef = useRef(false);
  const [pendingDeleteProduct, setPendingDeleteProduct] =
    useState<Product | null>(null);

  const confirmTitleId = useId();

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const isDeletingPending =
    pendingDeleteProduct !== null &&
    Number(deletingId) === Number(pendingDeleteProduct.id);

  function handleOpenAddModal() {
    resetForm();
    addModalRef.current?.showModal();
  }

  function handleRequestDelete(product: Product) {
    setPendingDeleteProduct(product);
    deleteDialogRef.current?.showModal();
  }

  function isOutsideDeleteBox(event: ReactPointerEvent<HTMLDialogElement>): boolean {
    const box = deleteBoxRef.current;
    if (!box) return false;
    const rect = box.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  }

  function handleDeletePointerDown(event: ReactPointerEvent<HTMLDialogElement>) {
    if (supportsNativeClosedBy()) return;
    pressedOutsideDeleteRef.current =
      !isDeletingPending && isOutsideDeleteBox(event);
  }

  function handleDeletePointerUp(event: ReactPointerEvent<HTMLDialogElement>) {
    if (supportsNativeClosedBy()) return;
    if (
      pressedOutsideDeleteRef.current &&
      !isDeletingPending &&
      isOutsideDeleteBox(event)
    ) {
      deleteDialogRef.current?.close();
    }
    pressedOutsideDeleteRef.current = false;
  }

  async function handleConfirmDelete() {
    if (!pendingDeleteProduct) return;
    const deleted = await deleteProduct(pendingDeleteProduct.id);
    if (deleted) {
      deleteDialogRef.current?.close();
      setPendingDeleteProduct(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* HEADER BAR */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            Store Inventory
          </h1>
          <p className="mt-1 text-sm text-base-content/65">
            Manage, add, and update your store products
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleOpenAddModal}
          >
            <PlusCircleIcon className="size-5" aria-hidden="true" />
            <span>Add Product</span>
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-circle"
            aria-label="Refresh products"
            disabled={loading}
            onClick={fetchProducts}
          >
            <RefreshCwIcon
              className={`size-5 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <AddProductModal dialogRef={addModalRef} />

      {/* ERROR ALERT */}
      {error ? (
        <div role="alert" className="alert alert-error mb-8 shadow-sm">
          <AlertCircleIcon className="size-5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={fetchProducts}
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* LOADING / EMPTY / PRODUCT GRID */}
      {loading && products.length === 0 ? (
        <div
          className="flex h-64 items-center justify-center"
          role="status"
          aria-label="Loading products…"
        >
          <span
            className="loading loading-spinner loading-lg text-primary"
            aria-hidden="true"
          />
        </div>
      ) : products.length === 0 && !error ? (
        <div className="flex flex-col items-center justify-center space-y-4 rounded-2xl border border-base-content/10 bg-base-100 px-6 py-16 text-center shadow-sm">
          <div className="rounded-full bg-base-200 p-5">
            <PackageIcon className="size-12 text-primary" aria-hidden="true" />
          </div>
          <div className="max-w-sm space-y-1.5">
            <h2 className="text-xl font-semibold text-balance">
              No products found
            </h2>
            <p className="text-sm text-base-content/65">
              Get started by adding your first product to the store inventory.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary mt-2"
            onClick={handleOpenAddModal}
          >
            <PlusCircleIcon className="size-5" aria-hidden="true" />
            <span>Add First Product</span>
          </button>
        </div>
      ) : (
        <ul
          role="list"
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {products.map((product, index) => (
            <li key={product.id}>
              <ProductCard
                product={product}
                isPriority={index === 0}
                onRequestDelete={handleRequestDelete}
              />
            </li>
          ))}
        </ul>
      )}

      {/* NATIVE DELETE CONFIRMATION MODAL */}
      <dialog
        ref={deleteDialogRef}
        className="modal"
        {...({
          closedby: isDeletingPending ? "none" : "any",
        } as Record<string, string>)}
        aria-labelledby={confirmTitleId}
        onPointerDown={handleDeletePointerDown}
        onPointerUp={handleDeletePointerUp}
        onClose={() => {
          if (!isDeletingPending) {
            setPendingDeleteProduct(null);
          }
        }}
      >
        <div
          ref={deleteBoxRef}
          className="modal-box max-w-md border border-base-content/10"
        >
          <h2 id={confirmTitleId} className="text-lg font-bold">
            Delete Product?
          </h2>
          <p className="mt-2 text-sm text-base-content/75">
            Are you sure you want to permanently delete{" "}
            <strong className="text-base-content">
              {pendingDeleteProduct?.name ?? "this product"}
            </strong>
            ? This action cannot be undone.
          </p>

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={isDeletingPending}
              onClick={() => deleteDialogRef.current?.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-error"
              disabled={isDeletingPending}
              onClick={handleConfirmDelete}
            >
              {isDeletingPending ? (
                <>
                  <span
                    className="loading loading-spinner loading-sm"
                    aria-hidden="true"
                  />
                  <span>Deleting…</span>
                </>
              ) : (
                <>
                  <Trash2Icon className="size-4" aria-hidden="true" />
                  <span>Delete</span>
                </>
              )}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

export default HomePage;
