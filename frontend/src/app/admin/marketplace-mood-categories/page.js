"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ImagePlus,
  Pencil,
  Trash2,
  RefreshCw,
  X,
  Check,
  Eye,
  EyeOff,
  GripVertical,
  UploadCloud,
} from "lucide-react";
import OptimizedImage from "@/components/OptimizedImage";
import { apiRequest } from "@/lib/api";
import { notify } from "@/lib/notify";
import { uploadImagesDirectly } from "@/lib/cloudinaryUploads";

const inputClass =
  "w-full rounded-xl border border-[#DFE6DC] bg-white px-3 py-2.5 text-sm text-[#18352A] outline-none transition placeholder:text-slate-400 focus:border-[#7EAC8A] focus:ring-4 focus:ring-[#176B48]/[0.07]";
const emptyForm = {
  name: "",
  description: "",
  displayOrder: "0",
  isActive: true,
};

export default function MarketplaceMoodCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [filter, setFilter] = useState("all");
  const [draggedCategoryId, setDraggedCategoryId] = useState("");
  const [reordering, setReordering] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest("marketplace-mood-categories/admin");
      setCategories(response.data?.categories || []);
    } catch (err) {
      const message = err.message || "Could not load mood categories.";
      setError(message);
      notify.error("Couldn't load categories", message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    loadCategories();
  }, [loadCategories]);
  useEffect(
    () => () => {
      if (preview.startsWith("blob:")) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const counts = useMemo(
    () => ({
      all: categories.length,
      active: categories.filter((item) => item.isActive).length,
      hidden: categories.filter((item) => !item.isActive).length,
    }),
    [categories],
  );
  const visible = categories.filter(
    (item) =>
      filter === "all" ||
      (filter === "active" ? item.isActive : !item.isActive),
  );

  function resetForm() {
    setEditingId("");
    setForm(emptyForm);
    setFile(null);
    setPreview("");
  }
  function startEdit(item) {
    setEditingId(item._id);
    setForm({
      name: item.name || "",
      description: item.description || "",
      displayOrder: String(item.displayOrder ?? 0),
      isActive: Boolean(item.isActive),
    });
    setFile(null);
    setPreview(item.image?.url || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function chooseFile(event) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (!/^image\/(jpeg|png|webp|avif)$/.test(selected.type)) {
      const message = "Choose a JPG, PNG, WebP or AVIF image.";
      setError(message);
      notify.warning("Unsupported image", message);
      return;
    }
    setError("");
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  }
  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const categoryName = String(form?.name || "").trim();
      if (!categoryName) {
        throw new Error("Enter a category name before saving.");
      }
      if (!editingId && !file) {
        throw new Error("Please upload a cover image for this category.");
      }

      // This API route uses signed direct-to-Cloudinary uploads. Its backend
      // controller reads req.body.imageAsset (not req.file and not body.image).
      // Upload the image first, then save the returned Cloudinary metadata.
      const uploadedAssets = file
        ? await uploadImagesDirectly([file], {
            folder: "kaduna-explorer/marketplace/mood-categories",
          })
        : [];
      const uploadedImageAsset = uploadedAssets[0] || null;

      if (
        file &&
        (!uploadedImageAsset?.url ||
          !uploadedImageAsset?.publicId ||
          uploadedImageAsset?.type !== "upload")
      ) {
        throw new Error(
          "Cloudinary did not return a valid public category image. Please retry the upload.",
        );
      }

      const body = {
        name: categoryName,
        description: String(form?.description || "").trim(),
        displayOrder: Math.max(0, Number(form?.displayOrder) || 0),
        isActive: Boolean(form?.isActive),
        ...(uploadedImageAsset ? { imageAsset: uploadedImageAsset } : {}),
      };

      const response = await apiRequest(
        editingId
          ? `marketplace-mood-categories/admin/${editingId}`
          : "marketplace-mood-categories/admin",
        { method: editingId ? "PATCH" : "POST", body },
      );

      const savedCategory = response?.data?.category;
      if (!savedCategory?._id) {
        throw new Error(
          "The server did not return the saved category. Refresh the list and verify before retrying.",
        );
      }
      if (
        uploadedImageAsset &&
        (savedCategory?.image?.publicId !== uploadedImageAsset.publicId ||
          savedCategory?.image?.url !== uploadedImageAsset.url)
      ) {
        throw new Error(
          "The category details were saved, but the server did not confirm the new cover image. The image change is not confirmed.",
        );
      }

      const message = editingId
        ? "Category and cover image updated successfully."
        : "Category added successfully.";
      setNotice(message);
      notify.success(
        editingId ? "Category updated" : "Category added",
        message,
      );
      resetForm();
      await loadCategories();
    } catch (err) {
      const message = err?.message || "Could not save category.";
      setError(message);
      notify.error("Category not saved", message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(item) {
    try {
      await apiRequest(`marketplace-mood-categories/admin/${item._id}`, {
        method: "PATCH",
        body: { isActive: !item.isActive },
      });
      const message = `${item.name} ${item.isActive ? "hidden" : "published"} on Marketplace.`;
      setNotice(message);
      notify.success(
        item.isActive ? "Category hidden" : "Category published",
        message,
      );
      await loadCategories();
    } catch (err) {
      const message = err.message || "Could not update category.";
      setError(message);
      notify.error("Category not updated", message);
    }
  }
  async function remove(item) {
    setDeleteTarget(item);
  }

  async function confirmRemove() {
    if (!deleteTarget || deleting) return;
    const item = deleteTarget;
    setDeleting(true);
    try {
      await apiRequest(`marketplace-mood-categories/admin/${item._id}`, {
        method: "DELETE",
      });
      if (editingId === item._id) resetForm();
      const message = `${item.name} deleted.`;
      setNotice(message);
      notify.success("Category deleted", message);
      setDeleteTarget(null);
      await loadCategories();
    } catch (err) {
      const message = err.message || "Could not delete category.";
      setError(message);
      notify.error("Category not deleted", message);
    } finally {
      setDeleting(false);
    }
  }

  function handleCategoryDragStart(event, item) {
    if (filter !== "all" || reordering) {
      event.preventDefault();
      return;
    }

    setDraggedCategoryId(item._id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", item._id);
  }

  function handleCategoryDragOver(event, item) {
    if (!draggedCategoryId || draggedCategoryId === item._id || reordering) {
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }

  async function handleCategoryDrop(event, targetItem) {
    event.preventDefault();
    const sourceId =
      draggedCategoryId || event.dataTransfer.getData("text/plain");
    setDraggedCategoryId("");

    if (!sourceId || sourceId === targetItem._id || reordering) return;

    const currentIndex = categories.findIndex((item) => item._id === sourceId);
    const targetIndex = categories.findIndex(
      (item) => item._id === targetItem._id,
    );
    if (currentIndex < 0 || targetIndex < 0) return;

    const reordered = [...categories];
    const [movedCategory] = reordered.splice(currentIndex, 1);
    reordered.splice(targetIndex, 0, movedCategory);
    const previousCategories = categories;

    // Update the interface immediately, then persist the new positions using
    // the existing authenticated category PATCH endpoint.
    setCategories(reordered);
    setReordering(true);
    setError("");
    setNotice("");

    try {
      await Promise.all(
        reordered.map((category, index) =>
          apiRequest(`marketplace-mood-categories/admin/${category._id}`, {
            method: "PATCH",
            body: { displayOrder: index },
          }),
        ),
      );

      setCategories(
        reordered.map((category, index) => ({
          ...category,
          displayOrder: index,
        })),
      );
      const message = `${movedCategory.name} moved to position ${targetIndex + 1}.`;
      setNotice(message);
      notify.success("Category order updated", message);
    } catch (err) {
      // Some requests may have reached the server before a failure. Reload the
      // saved order so the admin view always matches the database.
      try {
        const response = await apiRequest("marketplace-mood-categories/admin");
        setCategories(response.data?.categories || previousCategories);
      } catch {
        setCategories(previousCategories);
      }
      const message =
        err?.message || "Could not save the new category order. Please retry.";
      setError(message);
      notify.error("Category order not saved", message);
    } finally {
      setReordering(false);
    }
  }

  function handleCategoryDragEnd() {
    setDraggedCategoryId("");
  }

  return (
    <main className="min-h-screen bg-[#F5F7F4] px-4 py-7 text-[#18352A] sm:px-7 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-extrabold tracking-[.2em] text-[#B85A16]">
              MARKETPLACE CONTENT
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight">
              Explore by Mood
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Manage the circular photo covers customers see on the Marketplace.
            </p>
          </div>
          <button
            onClick={loadCategories}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold shadow-sm"
          >
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800"
          >
            {notice}
          </div>
        )}

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Your mood categories</h2>
                <p className="text-xs text-slate-500">
                  {counts.all} total · {counts.active} visible · {counts.hidden}{" "}
                  hidden
                </p>
              </div>
              <div className="flex rounded-xl bg-[#E9EFE9] p-1">
                {[
                  ["all", `All (${counts.all})`],
                  ["active", `Visible (${counts.active})`],
                  ["hidden", `Hidden (${counts.hidden})`],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => setFilter(value)}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold ${filter === value ? "bg-white text-[#1D4B37] shadow-sm" : "text-slate-600"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#E5EADF] bg-white px-3 py-2 text-xs text-slate-600">
              <GripVertical size={15} className="shrink-0 text-[#B85A16]" />
              {filter === "all" ? (
                <span>
                  Drag any category using its grip handle to change its
                  position. The new order saves automatically.
                  {reordering ? " Saving order…" : ""}
                </span>
              ) : (
                <span>
                  Switch to All to reorder categories, including hidden ones.
                </span>
              )}
            </div>
            {loading ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-52 animate-pulse rounded-2xl bg-white"
                  />
                ))}
              </div>
            ) : visible.length ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {visible.map((item) => (
                  <article
                    key={item._id}
                    onDragOver={(event) => handleCategoryDragOver(event, item)}
                    onDrop={(event) => handleCategoryDrop(event, item)}
                    onDragEnd={handleCategoryDragEnd}
                    className={`group relative rounded-2xl border bg-white p-3 shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${item.isActive ? "border-[#E0E8DF]" : "border-dashed border-slate-300 opacity-75"} ${draggedCategoryId === item._id ? "opacity-40" : ""}`}
                  >
                    {filter === "all" && (
                      <button
                        type="button"
                        draggable={!reordering}
                        disabled={reordering}
                        aria-label={`Drag to reorder ${item.name}`}
                        title="Drag to change position"
                        onDragStart={(event) =>
                          handleCategoryDragStart(event, item)
                        }
                        className="absolute left-3 top-3 z-10 inline-flex h-8 w-8 cursor-grab items-center justify-center rounded-lg border border-[#E0E8DF] bg-white/95 text-[#587263] shadow-sm hover:bg-[#EAF1EB] active:cursor-grabbing disabled:cursor-wait"
                      >
                        <GripVertical size={16} />
                      </button>
                    )}
                    <div className="relative mx-auto mb-3 aspect-square w-full max-w-[172px] overflow-hidden rounded-full border-[5px] border-white bg-[#EEF1EB] shadow-[0_0_0_1px_#DCE5DA,0_5px_16px_rgba(24,53,42,.12)]">
                      {item.image?.url ? (
                        <OptimizedImage
                          src={item.image.url}
                          alt={item.image.alt || item.name}
                          fill
                          sizes="(max-width: 640px) 42vw, 172px"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-4xl font-bold text-[#78907F]">
                          {item.name?.charAt(0)?.toUpperCase()}
                        </div>
                      )}
                      <span
                        className={`absolute bottom-2 right-2 h-4 w-4 rounded-full border-[3px] border-white ${item.isActive ? "bg-[#D8B83F]" : "bg-slate-400"}`}
                      />
                    </div>
                    <div className="text-center">
                      <h3 className="truncate text-sm font-bold">
                        {item.name}
                      </h3>
                      <p className="mt-1 min-h-8 line-clamp-2 text-[11px] text-slate-500">
                        {item.description || "No short description"}
                      </p>
                      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Order {item.displayOrder ?? 0} ·{" "}
                        {item.isActive ? "Visible" : "Hidden"}
                      </p>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-1.5">
                      <button
                        title="Edit category"
                        onClick={() => startEdit(item)}
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#EAF1EB] px-2 py-2 text-xs font-semibold text-[#1D4B37]"
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        title={
                          item.isActive ? "Hide category" : "Show category"
                        }
                        onClick={() => toggleActive(item)}
                        className="inline-flex items-center justify-center rounded-lg bg-[#F4F5F2] px-2 py-2 text-xs font-semibold text-slate-600"
                      >
                        {item.isActive ? (
                          <EyeOff size={14} />
                        ) : (
                          <Eye size={14} />
                        )}
                      </button>
                      <button
                        title="Delete category"
                        onClick={() => remove(item)}
                        className="inline-flex items-center justify-center rounded-lg bg-red-50 px-2 py-2 text-xs font-semibold text-red-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                No categories in this view.
              </div>
            )}
          </section>

          <aside className="xl:sticky xl:top-5">
            <form
              onSubmit={submit}
              className="rounded-2xl border border-[#E0E8DF] bg-white p-5 shadow-sm"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-extrabold tracking-[.18em] text-[#B85A16]">
                    CATEGORY BUILDER
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold">
                    {editingId ? "Edit mood category" : "Add mood category"}
                  </h2>
                </div>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
                    aria-label="Cancel editing"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
              <label className="mb-1.5 block text-xs font-bold">
                Category name
              </label>
              <input
                required
                maxLength={60}
                className={`${inputClass} mb-4`}
                placeholder="e.g. Fashion"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <label className="mb-1.5 block text-xs font-bold">
                Short description
              </label>
              <textarea
                maxLength={140}
                rows={2}
                className={`${inputClass} mb-4 resize-y`}
                placeholder="A short line about this category"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
              <label className="mb-1.5 block text-xs font-bold">
                Display order
              </label>
              <input
                type="number"
                min="0"
                className={`${inputClass} mb-4`}
                value={form.displayOrder}
                onChange={(e) =>
                  setForm({ ...form, displayOrder: e.target.value })
                }
              />
              <label className="mb-2 block text-xs font-bold">
                Circular cover image
              </label>
              <label className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-[#C9D8CB] bg-[#F8FAF7] p-4 text-center transition hover:border-[#6C9B79]">
                {preview ? (
                  <div className="relative mb-3 h-32 w-32 overflow-hidden rounded-full border-4 border-white shadow-lg">
                    {preview.startsWith("blob:") ? (
                      <img
                        src={preview}
                        alt="Selected category preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <OptimizedImage
                        src={preview}
                        alt="Current category cover"
                        fill
                        sizes="128px"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                ) : (
                  <div className="mb-3 grid h-28 w-28 place-items-center rounded-full bg-[#E9EFE9] text-[#53765D]">
                    <ImagePlus size={34} />
                  </div>
                )}
                <span className="inline-flex items-center gap-2 text-sm font-bold text-[#1D4B37]">
                  <UploadCloud size={16} />
                  {preview ? "Replace cover image" : "Upload cover image"}
                </span>
                <span className="mt-1 text-[11px] text-slate-500">
                  Square image recommended · JPG, PNG or WebP · Max 5 MB
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="sr-only"
                  onChange={chooseFile}
                />
              </label>
              <label className="mt-4 flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#24513B]"
                />{" "}
                Show on Marketplace
              </label>
              <button
                disabled={saving}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#214D39] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#173C2B] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  <Check size={16} />
                )}{" "}
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save changes"
                    : "Add category"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="mt-2 w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-50"
                >
                  Cancel editing
                </button>
              )}
              <p className="mt-3 text-[11px] leading-5 text-slate-400">
                Your image is uploaded to Cloudinary and delivered through the
                existing image optimisation component. Replacing a cover uses a
                new versioned asset URL so browser caches update correctly.
              </p>
            </form>
          </aside>
        </div>
      </div>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-[#10251b]/55 p-3 backdrop-blur-sm sm:items-center sm:p-5"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleting)
              setDeleteTarget(null);
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-category-title"
            className="w-full max-w-md ke-dialog-in rounded-[26px] border border-white/70 bg-[#fffefa] p-5 shadow-[0_24px_80px_rgba(8,25,16,.28)] sm:p-6"
          >
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-600">
              <Trash2 size={25} />
            </div>
            <h2
              id="delete-category-title"
              className="mt-4 text-center text-xl font-extrabold tracking-tight text-[#18352A]"
            >
              Delete this category?
            </h2>
            <p className="mt-2 text-center text-sm leading-6 text-slate-600">
              Delete <strong>{deleteTarget.name}</strong>? This removes its
              mood-category entry and cover image. Existing product category
              text is not changed.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="min-h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Keep category
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmRemove}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  <Trash2 size={16} />
                )}
                {deleting ? "Deleting…" : "Delete category"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
