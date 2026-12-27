import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  DollarSignIcon,
  ImageIcon,
  ImageOffIcon,
  Package2Icon,
  SaveIcon,
  Trash2Icon,
} from "lucide-react";
import { useProductStore } from "../store/useProductStore.ts";
import type { ProductField, ProductValidationErrors } from "../types/product.ts";
import { formatCurrency } from "../utils/formatCurrency.ts";
import {
  validateProductField,
  validateProductForm,
} from "../utils/validateProduct.ts";

type FormSubmitEvent = Parameters<
  NonNullable<ComponentProps<"form">["onSubmit"]>
>[0];

const FIELD_ORDER: readonly ProductField[] = ["name", "price", "image"];

const FIELD_LABELS: Record<ProductField, string> = {
  name: "Product Name",
  price: "Price (USD)",
  image: "Image URL",
};

function supportsNativeClosedBy(): boolean {
  return (
    typeof HTMLDialogElement !== "undefined" &&
    "closedBy" in HTMLDialogElement.prototype
  );
}

function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const currentProduct = useProductStore((state) => state.currentProduct);
  const formData = useProductStore((state) => state.formData);
  const setFormData = useProductStore((state) => state.setFormData);
  const resetForm = useProductStore((state) => state.resetForm);
  const loading = useProductStore((state) => state.loading);
  const isSubmitting = useProductStore((state) => state.isSubmitting);
  const deletingId = useProductStore((state) => state.deletingId);
  const error = useProductStore((state) => state.error);
  const fetchProduct = useProductStore((state) => state.fetchProduct);
  const updateProduct = useProductStore((state) => state.updateProduct);
  const deleteProduct = useProductStore((state) => state.deleteProduct);

  const [errors, setErrors] = useState<ProductValidationErrors>({});
  const [touched, setTouched] = useState<Partial<Record<ProductField, boolean>>>({});
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const confirmDialogRef = useRef<HTMLDialogElement | null>(null);
  const confirmBoxRef = useRef<HTMLDivElement | null>(null);
  const pressedOutsideRef = useRef(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const priceInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const baseId = useId();
  const nameId = `${baseId}-name`;
  const priceId = `${baseId}-price`;
  const imageId = `${baseId}-image`;
  const confirmTitleId = `${baseId}-confirm-title`;

  const inputRefs: Record<ProductField, RefObject<HTMLInputElement | null>> = {
    name: nameInputRef,
    price: priceInputRef,
    image: imageInputRef,
  };

  useEffect(() => {
    if (id) {
      fetchProduct(id);
    }
    return () => {
      resetForm();
    };
  }, [id, fetchProduct, resetForm]);

  const isDeleting = id !== undefined && Number(deletingId) === Number(id);

  function handleFieldChange(field: ProductField, value: string) {
    setFormData({ ...formData, [field]: value });
    if (errors[field]) {
      const nextError = validateProductField(field, value);
      if (!nextError) {
        setErrors((prev) => {
          const copy = { ...prev };
          delete copy[field];
          return copy;
        });
        setLiveAnnouncement("");
      }
    }
  }

  function handleFieldBlur(field: ProductField) {
    if (!touched[field] && !formData[field]) return;
    setTouched((prev) => ({ ...prev, [field]: true }));
    const message = validateProductField(field, formData[field]);
    setErrors((prev) => {
      const copy = { ...prev };
      if (message) copy[field] = message;
      else delete copy[field];
      return copy;
    });
    setLiveAnnouncement(message ? `${FIELD_LABELS[field]}: ${message}` : "");
  }

  async function handleSave(event: FormSubmitEvent) {
    event.preventDefault();
    if (!id) return;

    const validationErrors = validateProductForm(formData);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setTouched({ name: true, price: true, image: true });
      const firstInvalidField = FIELD_ORDER.find(
        (key) => validationErrors[key]
      );
      if (firstInvalidField) {
        inputRefs[firstInvalidField].current?.focus();
      }
      return;
    }

    await updateProduct(id);
  }

  function isOutsideConfirmBox(event: ReactPointerEvent<HTMLDialogElement>): boolean {
    const box = confirmBoxRef.current;
    if (!box) return false;
    const rect = box.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  }

  function handleConfirmPointerDown(event: ReactPointerEvent<HTMLDialogElement>) {
    if (supportsNativeClosedBy()) return;
    pressedOutsideRef.current = !isDeleting && isOutsideConfirmBox(event);
  }

  function handleConfirmPointerUp(event: ReactPointerEvent<HTMLDialogElement>) {
    if (supportsNativeClosedBy()) return;
    if (pressedOutsideRef.current && !isDeleting && isOutsideConfirmBox(event)) {
      confirmDialogRef.current?.close();
    }
    pressedOutsideRef.current = false;
  }

  async function handleConfirmDelete() {
    if (!id) return;
    const deleted = await deleteProduct(id);
    if (deleted) {
      confirmDialogRef.current?.close();
      navigate("/");
    }
  }

  if (loading) {
    return (
      <div
        className="flex min-h-[60vh] items-center justify-center"
        role="status"
        aria-label="Loading product…"
      >
        <span
          className="loading loading-spinner loading-lg text-primary"
          aria-hidden="true"
        />
      </div>
    );
  }

  if (error || !currentProduct) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div role="alert" className="alert alert-error mb-6 shadow-sm">
          <AlertCircleIcon className="size-5 shrink-0" aria-hidden="true" />
          <span>{error || "Product not found."}</span>
        </div>
        <Link to="/" className="btn btn-primary">
          <ArrowLeftIcon className="size-4" aria-hidden="true" />
          <span>Back to Products</span>
        </Link>
      </div>
    );
  }

  const previewUrl = formData.image.trim() || currentProduct.image;
  const isValidPreviewUrl =
    Boolean(previewUrl) && !validateProductField("image", previewUrl);
  const showPreviewImage = isValidPreviewUrl && failedImageUrl !== previewUrl;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <Link to="/" className="btn btn-ghost mb-6 gap-2">
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        <span>Back to Products</span>
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* PRODUCT IMAGE PREVIEW */}
        <div className="overflow-hidden rounded-2xl border border-base-content/10 bg-base-100 shadow-lg">
          <div className="relative aspect-square w-full bg-base-200">
            {showPreviewImage ? (
              <img
                src={previewUrl}
                alt={formData.name || currentProduct.name}
                width={640}
                height={640}
                fetchPriority="high"
                onError={() => setFailedImageUrl(previewUrl)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-base-content/45">
                <ImageOffIcon className="size-12" aria-hidden="true" />
                <span className="text-sm font-medium">
                  Enter a valid image URL to preview
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-base-content/10 px-5 py-3 text-xs text-base-content/60">
            <span className="tabular-nums">Product ID #{currentProduct.id}</span>
            <span className="font-semibold text-primary tabular-nums">
              {formatCurrency(formData.price || currentProduct.price || 0)}
            </span>
          </div>
        </div>

        {/* EDIT PRODUCT FORM */}
        <div className="card border border-base-content/10 bg-base-100 shadow-lg">
          <div className="card-body">
            <h1 className="card-title mb-4 text-2xl font-bold text-balance">
              Edit Product
            </h1>

            <form
              method="POST"
              action={`/api/products/${id ?? ""}`}
              onSubmit={handleSave}
              noValidate
              className="space-y-5"
            >
              {/* PRODUCT NAME */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor={nameId} className="text-sm font-medium">
                  Product Name{" "}
                  <span aria-hidden="true" className="text-error">
                    *
                  </span>
                </label>
                <div
                  className={`input w-full ${errors.name ? "input-error" : ""}`}
                >
                  <Package2Icon
                    className="size-5 shrink-0 text-base-content/50"
                    aria-hidden="true"
                  />
                  <input
                    ref={nameInputRef}
                    id={nameId}
                    name="name"
                    type="text"
                    autoComplete="off"
                    placeholder="Enter product name…"
                    maxLength={255}
                    required
                    enterKeyHint="next"
                    value={formData.name}
                    aria-invalid={errors.name ? "true" : "false"}
                    aria-describedby={errors.name ? `${nameId}-error` : undefined}
                    onChange={(e) => {
                      setTouched((prev) => ({ ...prev, name: true }));
                      handleFieldChange("name", e.target.value);
                    }}
                    onBlur={() => handleFieldBlur("name")}
                  />
                </div>
                {errors.name ? (
                  <p
                    id={`${nameId}-error`}
                    className="flex items-center gap-1.5 text-xs text-error"
                  >
                    <AlertCircleIcon
                      className="size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{errors.name}</span>
                  </p>
                ) : null}
              </div>

              {/* PRODUCT PRICE */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor={priceId} className="text-sm font-medium">
                  Price (USD){" "}
                  <span aria-hidden="true" className="text-error">
                    *
                  </span>
                </label>
                <div
                  className={`input w-full ${errors.price ? "input-error" : ""}`}
                >
                  <DollarSignIcon
                    className="size-5 shrink-0 text-base-content/50"
                    aria-hidden="true"
                  />
                  <input
                    ref={priceInputRef}
                    id={priceId}
                    name="price"
                    type="number"
                    autoComplete="off"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="0.00"
                    required
                    enterKeyHint="next"
                    value={formData.price}
                    aria-invalid={errors.price ? "true" : "false"}
                    aria-describedby={
                      errors.price ? `${priceId}-error` : undefined
                    }
                    onChange={(e) => {
                      setTouched((prev) => ({ ...prev, price: true }));
                      handleFieldChange("price", e.target.value);
                    }}
                    onBlur={() => handleFieldBlur("price")}
                  />
                </div>
                {errors.price ? (
                  <p
                    id={`${priceId}-error`}
                    className="flex items-center gap-1.5 text-xs text-error"
                  >
                    <AlertCircleIcon
                      className="size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{errors.price}</span>
                  </p>
                ) : null}
              </div>

              {/* PRODUCT IMAGE URL */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor={imageId} className="text-sm font-medium">
                  Image URL{" "}
                  <span aria-hidden="true" className="text-error">
                    *
                  </span>
                </label>
                <div
                  className={`input w-full ${errors.image ? "input-error" : ""}`}
                >
                  <ImageIcon
                    className="size-5 shrink-0 text-base-content/50"
                    aria-hidden="true"
                  />
                  <input
                    ref={imageInputRef}
                    id={imageId}
                    name="image"
                    type="url"
                    autoComplete="off"
                    placeholder="https://example.com/image.jpg…"
                    maxLength={255}
                    required
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="done"
                    value={formData.image}
                    aria-invalid={errors.image ? "true" : "false"}
                    aria-describedby={
                      errors.image ? `${imageId}-error` : undefined
                    }
                    onChange={(e) => {
                      setTouched((prev) => ({ ...prev, image: true }));
                      handleFieldChange("image", e.target.value);
                    }}
                    onBlur={() => handleFieldBlur("image")}
                  />
                </div>
                {errors.image ? (
                  <p
                    id={`${imageId}-error`}
                    className="flex items-center gap-1.5 text-xs text-error"
                  >
                    <AlertCircleIcon
                      className="size-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{errors.image}</span>
                  </p>
                ) : null}
              </div>

              {/* FORM ACTIONS */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                <button
                  type="button"
                  className="btn btn-error btn-outline"
                  disabled={isSubmitting || isDeleting}
                  onClick={() => confirmDialogRef.current?.showModal()}
                >
                  <Trash2Icon className="size-4" aria-hidden="true" />
                  <span>Delete Product</span>
                </button>

                <button
                  type="submit"
                  className="btn btn-primary min-w-36"
                  disabled={isSubmitting || isDeleting}
                >
                  {isSubmitting ? (
                    <>
                      <span
                        className="loading loading-spinner loading-sm"
                        aria-hidden="true"
                      />
                      <span>Saving…</span>
                    </>
                  ) : (
                    <>
                      <SaveIcon className="size-4" aria-hidden="true" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* NATIVE DELETE CONFIRMATION MODAL */}
      <dialog
        ref={confirmDialogRef}
        className="modal"
        {...({ closedby: isDeleting ? "none" : "any" } as Record<string, string>)}
        aria-labelledby={confirmTitleId}
        onPointerDown={handleConfirmPointerDown}
        onPointerUp={handleConfirmPointerUp}
      >
        <div
          ref={confirmBoxRef}
          className="modal-box max-w-md border border-base-content/10"
        >
          <h2 id={confirmTitleId} className="text-lg font-bold">
            Delete Product?
          </h2>
          <p className="mt-2 text-sm text-base-content/75">
            Are you sure you want to permanently delete{" "}
            <strong className="text-base-content">{currentProduct.name}</strong>?
            This action cannot be undone.
          </p>

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={isDeleting}
              onClick={() => confirmDialogRef.current?.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-error"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? (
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

export default ProductPage;
