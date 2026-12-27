import {
  useId,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import {
  AlertCircleIcon,
  DollarSignIcon,
  ImageIcon,
  Package2Icon,
  PlusCircleIcon,
  XIcon,
} from "lucide-react";
import { useProductStore } from "../store/useProductStore.ts";
import type { ProductField, ProductValidationErrors } from "../types/product.ts";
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

interface AddProductModalProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
}

function AddProductModal({ dialogRef }: AddProductModalProps) {
  const formData = useProductStore((state) => state.formData);
  const setFormData = useProductStore((state) => state.setFormData);
  const resetForm = useProductStore((state) => state.resetForm);
  const addProduct = useProductStore((state) => state.addProduct);
  const isSubmitting = useProductStore((state) => state.isSubmitting);

  const [errors, setErrors] = useState<ProductValidationErrors>({});
  const [touched, setTouched] = useState<Partial<Record<ProductField, boolean>>>({});
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const modalBoxRef = useRef<HTMLDivElement | null>(null);
  const pressedOutsideRef = useRef(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const priceInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const baseId = useId();
  const titleId = `${baseId}-title`;
  const nameId = `${baseId}-name`;
  const priceId = `${baseId}-price`;
  const imageId = `${baseId}-image`;

  const inputRefs: Record<ProductField, RefObject<HTMLInputElement | null>> = {
    name: nameInputRef,
    price: priceInputRef,
    image: imageInputRef,
  };

  function isOutsideModalBox(event: ReactPointerEvent<HTMLDialogElement>): boolean {
    const box = modalBoxRef.current;
    if (!box) return false;
    const rect = box.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDialogElement>) {
    if (supportsNativeClosedBy()) return;
    pressedOutsideRef.current = !isSubmitting && isOutsideModalBox(event);
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDialogElement>) {
    if (supportsNativeClosedBy()) return;
    if (pressedOutsideRef.current && !isSubmitting && isOutsideModalBox(event)) {
      dialogRef.current?.close();
    }
    pressedOutsideRef.current = false;
  }

  function handleDialogClose() {
    setErrors({});
    setTouched({});
    setLiveAnnouncement("");
    resetForm();
  }

  function handleCloseClick() {
    if (isSubmitting) return;
    dialogRef.current?.close();
  }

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

  async function handleSubmit(event: FormSubmitEvent) {
    event.preventDefault();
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

    const result = await addProduct();
    if (result.success) {
      dialogRef.current?.close();
    }
  }

  const trimmedImage = formData.image.trim();
  const showPreview =
    Boolean(trimmedImage) &&
    !validateProductField("image", trimmedImage) &&
    failedPreviewUrl !== trimmedImage;

  return (
    <dialog
      ref={dialogRef}
      id="add_product_modal"
      className="modal"
      {...({ closedby: isSubmitting ? "none" : "any" } as Record<string, string>)}
      aria-labelledby={titleId}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onClose={handleDialogClose}
    >
      <div ref={modalBoxRef} className="modal-box border border-base-content/10">
        <div role="status" aria-live="polite" className="sr-only">
          {liveAnnouncement}
        </div>

        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-xl font-bold">
            Add New Product
          </h2>
          <button
            type="button"
            className="btn btn-sm btn-circle btn-ghost"
            aria-label="Close modal"
            disabled={isSubmitting}
            onClick={handleCloseClick}
          >
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        </div>

        <form
          method="POST"
          action="/api/products"
          onSubmit={handleSubmit}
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
            <div className={`input w-full ${errors.name ? "input-error" : ""}`}>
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
                placeholder="Wireless Mechanical Keyboard…"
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
                <AlertCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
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
            <div className={`input w-full ${errors.price ? "input-error" : ""}`}>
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
                placeholder="99.99"
                required
                enterKeyHint="next"
                value={formData.price}
                aria-invalid={errors.price ? "true" : "false"}
                aria-describedby={errors.price ? `${priceId}-error` : undefined}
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
                <AlertCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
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
            <div className={`input w-full ${errors.image ? "input-error" : ""}`}>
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
                placeholder="https://images.unsplash.com/photo-…"
                maxLength={255}
                required
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                value={formData.image}
                aria-invalid={errors.image ? "true" : "false"}
                aria-describedby={errors.image ? `${imageId}-error` : undefined}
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
                <AlertCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.image}</span>
              </p>
            ) : null}
          </div>

          {/* LIVE IMAGE PREVIEW */}
          {showPreview ? (
            <div className="overflow-hidden rounded-xl border border-base-content/10 bg-base-200">
              <img
                src={trimmedImage}
                alt="New product preview"
                width={480}
                height={160}
                fetchPriority="low"
                onError={() => setFailedPreviewUrl(trimmedImage)}
                className="h-40 w-full object-cover"
              />
            </div>
          ) : null}

          {/* MODAL ACTIONS */}
          <div className="modal-action pt-2">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={isSubmitting}
              onClick={handleCloseClick}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary min-w-32"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <span
                    className="loading loading-spinner loading-sm"
                    aria-hidden="true"
                  />
                  <span>Adding…</span>
                </>
              ) : (
                <>
                  <PlusCircleIcon className="size-5" aria-hidden="true" />
                  <span>Add Product</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

export default AddProductModal;
