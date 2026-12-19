'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ArrowLeft, ArrowRight, Camera, Check, Loader2, X } from 'lucide-react';
import styles from './order.module.css';
import { compressImage } from '@/lib/clientUpload';
import { saveOrder } from '@/lib/myOrders';
import { ALLOWED_IMAGE_TYPES, MAX_REFERENCE_PHOTOS, PROJECT_TYPES } from '@/lib/validation';

interface Inspiration {
  id: string;
  title: string;
  imageUrl: string;
  category: string;
}

const DRAFT_KEY = 'crochetArtOrderDraft';
const DETAILS_KEY = 'crochetArtDeliveryDetails';
const BUDGETS = ['Under Rs. 2,000', 'Rs. 2,000–5,000', 'Rs. 5,000–10,000', 'Over Rs. 10,000', 'Not sure'];
const STEPS = ['What', 'Details', 'When', 'Contact'];

const emptyForm = {
  projectType: '',
  description: '',
  colors: '',
  size: '',
  neededBy: '',
  budget: '',
  name: '',
  phone: '',
  city: '',
  address: '',
};
type Form = typeof emptyForm;

/** Guess a project type from a shop category, for "order a custom version". */
function typeFromCategory(category: string): string {
  const c = category.toLowerCase();
  if (c.includes('bag')) return 'Bag';
  if (c.includes('blanket')) return 'Blanket';
  if (c.includes('amigurumi') || c.includes('toy')) return 'Amigurumi';
  if (c.includes('cloth') || c.includes('sweater')) return 'Clothing';
  if (c.includes('decor') || c.includes('home')) return 'Home Decor';
  if (c.includes('glove') || c.includes('scarf') || c.includes('hat') || c.includes('access')) return 'Accessory';
  return '';
}

export default function OrderWizard({ inspiration, initialType = '' }: { inspiration: Inspiration | null; initialType?: string }) {
  const router = useRouter();
  const { data: session } = useSession();
  // Coming from a "What would you like made?" tile: skip straight to the details.
  const [step, setStep] = useState(initialType ? 1 : 0);
  const [form, setForm] = useState<Form>(() => ({
    ...emptyForm,
    projectType: initialType || (inspiration ? typeFromCategory(inspiration.category) : ''),
    description: inspiration ? `Like your "${inspiration.title}", but ` : '',
  }));
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  // Make sure a problem message is visible, even at the bottom of a long step.
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [error]);

  // Restore a half-finished order and saved contact details from this phone.
  useEffect(() => {
    try {
      const draft = inspiration ? null : JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      const details = JSON.parse(localStorage.getItem(DETAILS_KEY) || 'null');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read from browser storage
      setForm((prev) => ({
        ...prev,
        ...(draft && typeof draft === 'object' ? draft : {}),
        ...(initialType ? { projectType: initialType } : {}),
        ...(details && typeof details === 'object'
          ? { name: details.name || prev.name, phone: details.phone || prev.phone, city: details.city || prev.city, address: details.address || prev.address }
          : {}),
      }));
    } catch {}
  }, [inspiration, initialType]);

  // Keep the draft as the customer types.
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {}
  }, [form]);

  const previews = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const displayName = form.name || session?.user?.name || '';
  const set = (field: keyof Form, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const goTo = (n: number) => {
    setError('');
    setStep(n);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const validateStep = (): string => {
    if (step === 0 && !form.projectType) return 'Please choose what you would like made.';
    if (step === 1 && form.description.trim().length < 10) return 'Please describe what you want in a few words (at least 10 characters).';
    if (step === 3) {
      if (!displayName.trim()) return 'Please enter your name.';
      if (form.phone.replace(/\D/g, '').length < 10) return 'Please enter your WhatsApp number, e.g. 0300 1234567.';
      if (!form.city.trim()) return 'Please enter your city.';
    }
    return '';
  };

  const next = () => {
    const problem = validateStep();
    if (problem) return setError(problem);
    if (step < STEPS.length - 1) goTo(step + 1);
    else submit();
  };

  const addPhotos = (list: FileList | null) => {
    setError('');
    if (!list) return;
    const incoming = Array.from(list).filter((f) => f.type.startsWith('image/'));
    if (incoming.length < list.length) setError('Only photos can be added here.');
    const room = MAX_REFERENCE_PHOTOS - photos.length;
    if (incoming.length > room) setError(`You can add up to ${MAX_REFERENCE_PHOTOS} photos.`);
    setPhotos((p) => [...p, ...incoming.slice(0, Math.max(0, room))]);
    if (fileInput.current) fileInput.current.value = '';
  };

  const submit = async () => {
    setSubmitting(true);
    setError('');
    try {
      const fd = new FormData();
      Object.entries({ ...form, name: displayName }).forEach(([k, v]) => fd.append(k, v));
      if (inspiration) fd.append('inspiredBy', inspiration.id);

      let compressed = await Promise.all(photos.map((p) => compressImage(p)));
      // The website accepts at most ~4.5 MB per request: shrink harder if needed.
      if (compressed.reduce((s, f) => s + f.size, 0) > 3.5 * 1024 * 1024) {
        compressed = await Promise.all(photos.map((p) => compressImage(p, 1100, 0.72)));
      }
      for (const file of compressed) {
        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) throw new Error(`"${file.name}" can't be uploaded. Please use a JPG or PNG photo.`);
        fd.append('images', file);
      }

      const res = await fetch('/api/order', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not send your request. Please try again.');

      const typeLabel = PROJECT_TYPES.find((t) => t.value === form.projectType)?.label ?? 'Custom order';
      saveOrder({ id: data.orderId, token: data.token, title: typeLabel });
      try {
        localStorage.removeItem(DRAFT_KEY);
        localStorage.setItem(DETAILS_KEY, JSON.stringify({ name: displayName, phone: form.phone, city: form.city, address: form.address }));
      } catch {}
      router.push(`/orders/${encodeURIComponent(data.orderId)}?k=${encodeURIComponent(data.token)}&new=1`);
    } catch (e) {
      setError((e as Error).message);
      setSubmitting(false);
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className={styles.page} ref={topRef}>
      <div className={styles.shell}>
        <header className={styles.header}>
          <h1 className={styles.title}>Order something custom</h1>
          <p className={styles.subtitle}>Tell us your idea. We&apos;ll send you a price here, and you approve it before we start.</p>
          <ol className={styles.progress} aria-label="Steps">
            {STEPS.map((s, i) => (
              <li key={s} className={i < step ? styles.done : i === step ? styles.current : ''}>
                <span>{i < step ? <Check size={14} /> : i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </header>

        {inspiration && (
          <div className={styles.inspiration}>
            <div className={styles.inspirationThumb}>
              <Image src={inspiration.imageUrl} alt="" fill sizes="64px" style={{ objectFit: 'cover' }} />
            </div>
            <div>
              <span className={styles.muted}>Custom version of</span>
              <strong>{inspiration.title}</strong>
            </div>
          </div>
        )}

        <div className={styles.card}>
          {step === 0 && (
            <section>
              <h2 className={styles.stepTitle}>What would you like us to make?</h2>
              <div className={styles.typeGrid}>
                {PROJECT_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    className={`${styles.typeTile} ${form.projectType === t.value ? styles.typeTileActive : ''}`}
                    onClick={() => {
                      set('projectType', t.value);
                      setError('');
                      setTimeout(() => goTo(1), 150);
                    }}
                    aria-pressed={form.projectType === t.value}
                  >
                    <span className={styles.typeEmoji} aria-hidden>{t.emoji}</span>
                    {t.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          {step === 1 && (
            <section className={styles.fields}>
              <h2 className={styles.stepTitle}>Describe your idea</h2>
              <label className={styles.field}>
                <span>What should it look like? *</span>
                <textarea
                  rows={5}
                  maxLength={2000}
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  placeholder="e.g. A small brown teddy bear with a red scarf, as a birthday gift"
                />
              </label>

              <div className={styles.field}>
                <span>Photos for reference (optional, up to {MAX_REFERENCE_PHOTOS})</span>
                <div className={styles.photoGrid}>
                  {previews.map((src, i) => (
                    <div key={src} className={styles.photoThumb}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a picked file */}
                      <img src={src} alt={`Reference ${i + 1}`} />
                      <button type="button" aria-label="Remove photo" onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}>
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  {photos.length < MAX_REFERENCE_PHOTOS && (
                    <button type="button" className={styles.addPhoto} onClick={() => fileInput.current?.click()}>
                      <Camera size={22} />
                      Add photo
                    </button>
                  )}
                </div>
                <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
              </div>

              <label className={styles.field}>
                <span>Colours (optional)</span>
                <input value={form.colors} maxLength={200} onChange={(e) => set('colors', e.target.value)} placeholder="e.g. pastel pink and white" />
              </label>
              <label className={styles.field}>
                <span>Size (optional)</span>
                <input value={form.size} maxLength={200} onChange={(e) => set('size', e.target.value)} placeholder="e.g. 20 cm tall, or adult medium" />
              </label>
            </section>
          )}

          {step === 2 && (
            <section className={styles.fields}>
              <h2 className={styles.stepTitle}>When do you need it?</h2>
              <label className={styles.field}>
                <span>Needed by (optional)</span>
                <input type="date" min={today} value={form.neededBy} onChange={(e) => set('neededBy', e.target.value)} />
                <small className={styles.muted}>Leave empty if there&apos;s no rush.</small>
              </label>
              <div className={styles.field}>
                <span>Your budget (optional)</span>
                <div className={styles.chips}>
                  {BUDGETS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      className={`${styles.chip} ${form.budget === b ? styles.chipActive : ''}`}
                      onClick={() => set('budget', form.budget === b ? '' : b)}
                      aria-pressed={form.budget === b}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className={styles.fields}>
              <h2 className={styles.stepTitle}>Where should we send your quote?</h2>
              <label className={styles.field}>
                <span>Your name *</span>
                <input autoComplete="name" maxLength={100} value={displayName} onChange={(e) => set('name', e.target.value)} />
              </label>
              <label className={styles.field}>
                <span>WhatsApp number *</span>
                <input type="tel" inputMode="tel" autoComplete="tel" maxLength={30} placeholder="0300 1234567" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
              </label>
              <label className={styles.field}>
                <span>City *</span>
                <input autoComplete="address-level2" maxLength={100} value={form.city} onChange={(e) => set('city', e.target.value)} />
              </label>
              <label className={styles.field}>
                <span>Delivery address (you can add it later)</span>
                <textarea rows={2} autoComplete="street-address" maxLength={500} value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="House #, street, area" />
              </label>

              <div className={styles.summary}>
                <strong>Your request</strong>
                <p>{PROJECT_TYPES.find((t) => t.value === form.projectType)?.label}: {form.description}</p>
                {photos.length > 0 && <p>{photos.length} photo(s) attached</p>}
              </div>
              <p className={styles.muted}>Sending this is free. You only pay after you accept our quote.</p>
            </section>
          )}

          {error && <p ref={errorRef} role="alert" className={styles.error}>{error}</p>}
        </div>
      </div>

      <div className={styles.actionBar}>
        <div className={styles.actionInner}>
          {step > 0 ? (
            <button type="button" className={styles.backBtn} onClick={() => goTo(step - 1)} disabled={submitting}>
              <ArrowLeft size={18} /> Back
            </button>
          ) : <span />}
          {step > 0 && (
            <button type="button" className={styles.nextBtn} onClick={next} disabled={submitting}>
              {submitting ? (
                <><Loader2 size={18} className={styles.spin} /> Sending…</>
              ) : step === STEPS.length - 1 ? (
                <>Send request <Check size={18} /></>
              ) : (
                <>Next <ArrowRight size={18} /></>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
