'use client';
import { useMemo, useState } from 'react';
import Image from 'next/image';
import { ArrowLeft, ChevronLeft, ChevronRight, Eye, Plus, Search, Star, Trash2, X, Play, ImagePlus } from 'lucide-react';
import { PRODUCT_CATEGORIES, formatRs } from '@/lib/validation';
import { thumbOf, type MediaItem } from '@/lib/media';
import { uploadDirect } from '@/lib/clientUpload';
import { useAdminApi } from './useAdminApi';
import styles from './admin.module.css';
import type { AdminProduct, Notify } from './types';

type Editing = AdminProduct | 'new' | null;

export default function ProjectsPanel({ products, notify }: { products: AdminProduct[]; notify: Notify }) {
  const [editing, setEditing] = useState<Editing>(null);
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const { call, busy } = useAdminApi(notify);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(
      (p) => p.isArchived === showArchived && (!q || p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)),
    );
  }, [products, query, showArchived]);

  const categories = useMemo(
    () => [...new Set([...PRODUCT_CATEGORIES, ...products.map((p) => p.category.trim())])].sort(),
    [products],
  );

  if (editing) {
    return (
      <ProjectForm
        key={editing === 'new' ? 'new' : editing.id}
        product={editing === 'new' ? null : editing}
        categories={categories}
        notify={notify}
        onDone={() => setEditing(null)}
      />
    );
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Projects</h1>
        <button className={styles.btnPrimarySm} onClick={() => setEditing('new')}><Plus size={18} /> Add</button>
      </div>
      <p className={styles.sectionHelp}>Your work shown in the shop and gallery. Customers can buy these or order a custom version.</p>

      <label className={styles.searchBox}>
        <Search size={18} />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects…" aria-label="Search projects" />
      </label>
      <div className={styles.chipRow}>
        <button className={`${styles.chip} ${!showArchived ? styles.chipActive : ''}`} onClick={() => setShowArchived(false)}>
          Showing on site <span>{products.filter((p) => !p.isArchived).length}</span>
        </button>
        <button className={`${styles.chip} ${showArchived ? styles.chipActive : ''}`} onClick={() => setShowArchived(true)}>
          Hidden <span>{products.filter((p) => p.isArchived).length}</span>
        </button>
      </div>

      {list.length === 0 ? (
        <div className={styles.emptyState}><p>{showArchived ? 'Nothing hidden.' : 'No projects yet. Tap Add to post your first one.'}</p></div>
      ) : (
        <div className={styles.cardList}>
          {list.map((p) => {
            const videos = p.media.filter((m) => m.type === 'video').length;
            return (
              <div key={p.id} className={styles.projectCard}>
                <button className={styles.projectMain} onClick={() => setEditing(p)}>
                  <span className={styles.projectThumb}>
                    <Image src={thumbOf(p.media[0] ?? { url: p.imageUrl, type: 'image' }, 200)} alt="" fill sizes="72px" style={{ objectFit: 'cover' }} />
                  </span>
                  <span className={styles.projectInfo}>
                    <strong>{p.title}</strong>
                    <span className={styles.muted}>{p.category} · {formatRs(p.price)}</span>
                    <span className={styles.muted}>
                      {p.media.length - videos} photo{p.media.length - videos === 1 ? '' : 's'}
                      {videos > 0 && ` · ${videos} video${videos === 1 ? '' : 's'}`}
                      {p.soldCount > 0 && ` · ${p.soldCount} sold`}
                      {p.avgRating !== null && <> · <Star size={12} fill="currentColor" /> {p.avgRating}</>}
                    </span>
                  </span>
                </button>
                <div className={styles.projectActions}>
                  {!p.isArchived ? (
                    <label className={styles.switch}>
                      <input
                        type="checkbox"
                        checked={p.inStock}
                        disabled={busy}
                        onChange={(e) => call('/api/admin/products', 'PATCH', { id: p.id, inStock: e.target.checked }, e.target.checked ? 'Marked in stock' : 'Marked made to order')}
                      />
                      <span>{p.inStock ? 'In stock' : 'Made to order'}</span>
                    </label>
                  ) : (
                    <button className={styles.btnGhost} disabled={busy} onClick={() => call('/api/admin/products', 'PATCH', { id: p.id, isArchived: false }, 'Showing on site again')}>
                      <Eye size={16} /> Show again
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ProjectForm({
  product,
  categories,
  notify,
  onDone,
}: {
  product: AdminProduct | null;
  categories: string[];
  notify: Notify;
  onDone: () => void;
}) {
  const { call, busy } = useAdminApi(notify);
  const [form, setForm] = useState({
    title: product?.title ?? '',
    description: product?.description ?? '',
    price: product ? String(product.price) : '',
    category: product?.category ?? '',
    inStock: product?.inStock ?? true,
  });
  const [media, setMedia] = useState<MediaItem[]>(product?.media ?? []);
  const [uploading, setUploading] = useState<{ name: string; pct: number; index: number; total: number } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, 15 - media.length);
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      try {
        setUploading({ name: file.name, pct: 0, index: i + 1, total: list.length });
        const item = await uploadDirect(file, 'products', (f) =>
          setUploading({ name: file.name, pct: Math.round(f * 100), index: i + 1, total: list.length }),
        );
        setMedia((m) => [...m, item]);
      } catch (e) {
        notify((e as Error).message, 'error');
      }
    }
    setUploading(null);
  };

  const move = (i: number, dir: -1 | 1) =>
    setMedia((m) => {
      const j = i + dir;
      if (j < 0 || j >= m.length) return m;
      const copy = [...m];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  const save = async () => {
    if (media.length === 0) return notify('Add at least one photo or video', 'error');
    const body = { ...form, media, ...(product ? { id: product.id } : {}) };
    const ok = await call('/api/admin/products', product ? 'PUT' : 'POST', body, product ? 'Project updated' : 'Project posted');
    if (ok) onDone();
  };

  return (
    <div>
      <div className={styles.pageHeader}>
        <button className={styles.iconBtn} onClick={onDone} aria-label="Back"><ArrowLeft size={22} /></button>
        <h1 className={styles.pageTitle}>{product ? 'Edit project' : 'New project'}</h1>
        <span />
      </div>

      <section className={styles.block}>
        <h3 className={styles.blockTitle}>Photos & videos</h3>
        <p className={styles.sectionHelp}>The first one is the cover. Use the arrows to change the order.</p>
        <div className={styles.mediaGrid}>
          {media.map((m, i) => (
            <div key={m.url} className={styles.mediaTile}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary thumbnail */}
              <img src={thumbOf(m, 300)} alt="" />
              {m.type === 'video' && <span className={styles.playMark}><Play size={14} fill="currentColor" /></span>}
              {i === 0 && <span className={styles.coverTag}>Cover</span>}
              <button className={styles.thumbRemove} aria-label="Remove" onClick={() => setMedia((all) => all.filter((_, j) => j !== i))}><X size={14} /></button>
              <div className={styles.mediaMove}>
                <button aria-label="Move left" disabled={i === 0} onClick={() => move(i, -1)}><ChevronLeft size={16} /></button>
                <button aria-label="Move right" disabled={i === media.length - 1} onClick={() => move(i, 1)}><ChevronRight size={16} /></button>
              </div>
            </div>
          ))}
          {media.length < 15 && !uploading && (
            <label className={styles.mediaAdd}>
              <ImagePlus size={26} />
              <span>Add photos / videos</span>
              <input type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            </label>
          )}
        </div>
        {uploading && (
          <div className={styles.progressBar} aria-live="polite">
            <div style={{ width: `${uploading.pct}%` }} />
            <span>Uploading {uploading.index}/{uploading.total} · {uploading.pct}%</span>
          </div>
        )}
        <p className={styles.muted}>Videos up to 100 MB. Short clips (under 1 minute) load fastest for customers.</p>
      </section>

      <section className={styles.block}>
        <div className={styles.form}>
          <label className={styles.field}>
            <span>Title</span>
            <input value={form.title} maxLength={120} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Pink bunny with bow" />
          </label>
          <label className={styles.field}>
            <span>Price (Rs)</span>
            <input type="number" inputMode="numeric" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          </label>
          <label className={styles.field}>
            <span>Category</span>
            <input list="project-categories" value={form.category} maxLength={50} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Pick or type" />
            <datalist id="project-categories">
              {categories.map((c) => <option key={c} value={c} />)}
            </datalist>
          </label>
          <label className={styles.field}>
            <span>Description</span>
            <textarea rows={4} maxLength={3000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Size, yarn, colours, how long it takes…" />
          </label>
          <label className={styles.switch}>
            <input type="checkbox" checked={form.inStock} onChange={(e) => setForm({ ...form, inStock: e.target.checked })} />
            <span>{form.inStock ? 'In stock: customers can buy it now' : 'Made to order'}</span>
          </label>
        </div>
      </section>

      <div className={styles.stickySave}>
        <button className={styles.btnPrimary} disabled={busy || !!uploading} onClick={save}>
          {product ? 'Save changes' : 'Post project'}
        </button>
      </div>

      {product && (
        <section className={styles.block}>
          {!product.isArchived && (
            <button className={styles.btnGhost} disabled={busy} onClick={async () => { if (await call('/api/admin/products', 'PATCH', { id: product.id, isArchived: true }, 'Hidden from the site')) onDone(); }}>
              Hide from site
            </button>
          )}
          {!confirmDelete ? (
            <button className={styles.btnDangerGhost} onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Delete project</button>
          ) : (
            <div className={styles.confirmBox}>
              <p>Delete “{product.title}”? If it was ever ordered it will be hidden instead, so old orders stay correct.</p>
              <div className={styles.btnRow}>
                <button className={styles.btnDangerSm} disabled={busy} onClick={async () => { if (await call(`/api/admin/products?id=${product.id}`, 'DELETE', undefined, 'Project removed')) onDone(); }}>Yes, delete</button>
                <button className={styles.btnSecondary} onClick={() => setConfirmDelete(false)}>Keep it</button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
