'use client';
import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { Archive, ArchiveRestore, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import styles from './admin.module.css';
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, PRODUCT_CATEGORIES, formatRs } from '@/lib/validation';
import type { AdminProduct, Notify } from './types';

interface Props {
  products: AdminProduct[];
  setProducts: React.Dispatch<React.SetStateAction<AdminProduct[]>>;
  notify: Notify;
}

const emptyForm = { title: '', price: '', category: 'Amigurumi', description: '', inStock: true };

export default function ProductsPanel({ products, setProducts, notify }: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [view, setView] = useState<'active' | 'archived'>('active');
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [image, setImage] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const preview = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const categories = useMemo(
    () => [...new Set([...PRODUCT_CATEGORIES, ...products.map((p) => p.category)])].sort(),
    [products],
  );

  const filtered = products.filter((p) => {
    if ((view === 'archived') !== p.isArchived) return false;
    if (category !== 'All' && p.category !== category) return false;
    const q = query.trim().toLowerCase();
    return !q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
  });
  const archivedCount = products.filter((p) => p.isArchived).length;

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setImage(null);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (p: AdminProduct) => {
    setEditing(p);
    setForm({ title: p.title, price: String(p.price), category: p.category, description: p.description, inStock: p.inStock });
    setImage(null);
    setFormError('');
    setFormOpen(true);
  };

  const pickImage = (file: File | null) => {
    setFormError('');
    if (!file) return setImage(null);
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) return setFormError('Image must be JPG, PNG, WEBP or GIF.');
    if (file.size > MAX_UPLOAD_BYTES) return setFormError('Image is too large (max 4 MB). Try a smaller photo.');
    setImage(file);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing && !image) return setFormError('Please add a product photo.');
    setSaving(true);
    setFormError('');

    const fd = new FormData();
    fd.append('title', form.title);
    fd.append('price', form.price);
    fd.append('category', form.category);
    fd.append('description', form.description);
    fd.append('inStock', String(form.inStock));
    if (editing) fd.append('id', editing.id);
    if (image) fd.append('image', image);

    try {
      const res = await fetch('/api/admin/products', { method: editing ? 'PUT' : 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not save product');

      const saved = data.product;
      setProducts((prev) =>
        editing
          ? prev.map((p) => (p.id === saved.id ? { ...p, ...saved, createdAt: p.createdAt } : p))
          : [{ ...saved, createdAt: new Date().toISOString(), soldCount: 0, reviewCount: 0, avgRating: null }, ...prev],
      );
      setFormOpen(false);
      notify(editing ? 'Product updated' : 'Product added to shop');
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const quickUpdate = async (p: AdminProduct, patch: { inStock?: boolean; isArchived?: boolean }, message: string) => {
    setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, ...patch } : x)));
    try {
      const res = await fetch('/api/admin/products', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: p.id, ...patch }),
      });
      if (!res.ok) throw new Error();
      notify(message);
    } catch {
      setProducts((prev) => prev.map((x) => (x.id === p.id ? p : x))); // roll back
      notify('Update failed', 'error');
    }
  };

  const remove = async (p: AdminProduct) => {
    const msg = p.soldCount > 0
      ? `"${p.title}" is part of past orders, so it will be archived (hidden from the shop) instead of deleted. Continue?`
      : `Delete "${p.title}" permanently? This cannot be undone.`;
    if (!window.confirm(msg)) return;
    try {
      const res = await fetch(`/api/admin/products?id=${encodeURIComponent(p.id)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Delete failed');
      if (data.archived) {
        setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, isArchived: true } : x)));
        notify('Product archived (it has past orders)');
      } else {
        setProducts((prev) => prev.filter((x) => x.id !== p.id));
        notify('Product deleted');
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h1 className={styles.panelTitle}>Products</h1>
        <button className={styles.primaryBtn} onClick={openNew}><Plus size={16} /> Add product</button>
      </div>

      {formOpen && (
        <form onSubmit={save} className={`${styles.card} ${styles.productForm}`}>
          <div className={styles.formHeader}>
            <h3>{editing ? `Edit “${editing.title}”` : 'New product'}</h3>
            <button type="button" className={styles.iconBtn} onClick={() => setFormOpen(false)} aria-label="Close"><X size={18} /></button>
          </div>

          <div className={styles.productFormGrid}>
            <div className={styles.imagePicker}>
              {preview || editing?.imageUrl ? (
                <div className={styles.imagePreview}>
                  <Image src={preview || editing!.imageUrl} alt="Product preview" fill sizes="200px" style={{ objectFit: 'cover' }} unoptimized={!!preview} />
                </div>
              ) : (
                <div className={`${styles.imagePreview} ${styles.imagePlaceholder}`}>No photo yet</div>
              )}
              <label className={styles.ghostBtn}>
                {preview || editing ? 'Change photo' : 'Choose photo'}
                <input type="file" accept={ALLOWED_IMAGE_TYPES.join(',')} hidden onChange={(e) => pickImage(e.target.files?.[0] ?? null)} />
              </label>
              <span className={styles.muted}>JPG/PNG/WEBP, max 4 MB</span>
            </div>

            <div className={styles.formFields}>
              <label className={styles.field}>
                <span>Title *</span>
                <input required maxLength={120} className={styles.input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </label>
              <div className={styles.fieldRow}>
                <label className={styles.field}>
                  <span>Price (Rs.) *</span>
                  <input required type="number" min="0" step="1" className={styles.input} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                </label>
                <label className={styles.field}>
                  <span>Category *</span>
                  <input required list="product-categories" maxLength={50} className={styles.input} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                  <datalist id="product-categories">
                    {categories.map((c) => <option key={c} value={c} />)}
                  </datalist>
                </label>
              </div>
              <label className={styles.field}>
                <span>Description *</span>
                <textarea required maxLength={3000} rows={4} className={styles.textarea} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </label>
              <label className={styles.checkboxLabel}>
                <input type="checkbox" checked={form.inStock} onChange={(e) => setForm({ ...form, inStock: e.target.checked })} />
                In stock (customers can buy it)
              </label>
            </div>
          </div>

          {formError && <p className={styles.formError}>{formError}</p>}
          <div className={styles.buttonRow}>
            <button type="submit" className={styles.primaryBtn} disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add product'}
            </button>
            <button type="button" className={styles.ghostBtn} onClick={() => setFormOpen(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className={styles.toolbar}>
        <label className={styles.searchBox}>
          <Search size={16} />
          <input type="search" placeholder="Search products…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={styles.select} aria-label="Category">
          <option value="All">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <div className={styles.segmented}>
          <button className={view === 'active' ? styles.segActive : ''} onClick={() => setView('active')}>Live</button>
          <button className={view === 'archived' ? styles.segActive : ''} onClick={() => setView('archived')}>Archived ({archivedCount})</button>
        </div>
      </div>

      <div className={styles.tableCard}>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Price</th>
                <th>Category</th>
                <th>Sold</th>
                <th>Rating</th>
                <th>In stock</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className={styles.emptyState}>{view === 'archived' ? 'No archived products.' : 'No products found.'}</td></tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className={styles.productCell}>
                        <div className={styles.thumb}>
                          <Image src={p.imageUrl} alt={p.title} fill sizes="48px" style={{ objectFit: 'cover' }} />
                        </div>
                        <strong>{p.title}</strong>
                      </div>
                    </td>
                    <td>{formatRs(p.price)}</td>
                    <td>{p.category}</td>
                    <td>{p.soldCount}</td>
                    <td>{p.avgRating ? `★ ${p.avgRating} (${p.reviewCount})` : <span className={styles.muted}>—</span>}</td>
                    <td>
                      <label className={styles.switch} title="Toggle stock">
                        <input
                          type="checkbox"
                          checked={p.inStock}
                          onChange={(e) => quickUpdate(p, { inStock: e.target.checked }, e.target.checked ? 'Marked in stock' : 'Marked out of stock')}
                        />
                        <span />
                      </label>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <button className={styles.iconBtn} onClick={() => openEdit(p)} title="Edit"><Pencil size={16} /></button>
                        {p.isArchived ? (
                          <button className={styles.iconBtn} onClick={() => quickUpdate(p, { isArchived: false }, 'Product restored to shop')} title="Restore to shop"><ArchiveRestore size={16} /></button>
                        ) : (
                          <button className={styles.iconBtn} onClick={() => quickUpdate(p, { isArchived: true }, 'Product hidden from shop')} title="Hide from shop (archive)"><Archive size={16} /></button>
                        )}
                        <button className={`${styles.iconBtn} ${styles.iconDanger}`} onClick={() => remove(p)} title="Delete"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
