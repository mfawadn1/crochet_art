'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Check, Copy, Loader2, Truck } from 'lucide-react';
import { saveOrder } from '@/lib/myOrders';
import { compressImage } from '@/lib/clientUpload';
import { formatRs } from '@/lib/validation';
import styles from './orderPage.module.css';

/** Calls the customer order API and refreshes the page on success. */
function useOrderAction(id: string, token: string) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (body: Record<string, unknown>): Promise<boolean> => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ k: token, ...body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Something went wrong');
      startTransition(() => router.refresh());
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { run, error, setError, busy: busy || pending };
}

export function SaveToDevice({ id, token, title }: { id: string; token: string; title: string }) {
  useEffect(() => saveOrder({ id, token, title }), [id, token, title]);
  return null;
}

export function QuoteActions({ id, token }: { id: string; token: string }) {
  const { run, error, busy } = useOrderAction(id, token);
  const [askChanges, setAskChanges] = useState(false);
  const [message, setMessage] = useState('');

  return (
    <div className={styles.quoteActions}>
      {!askChanges ? (
        <>
          <button className={styles.primaryBtn} disabled={busy} onClick={() => run({ action: 'accept' })}>
            {busy ? <Loader2 size={18} className={styles.spin} /> : <Check size={18} />} Accept quote
          </button>
          <button className={styles.secondaryBtn} disabled={busy} onClick={() => setAskChanges(true)}>
            Request changes
          </button>
        </>
      ) : (
        <form
          className={styles.changesForm}
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run({ action: 'changes', message })) setAskChanges(false);
          }}
        >
          <label htmlFor="changes">What would you like changed?</label>
          <textarea
            id="changes"
            rows={3}
            maxLength={1000}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g. Can it be a bit smaller to lower the price?"
          />
          <div className={styles.row}>
            <button type="submit" className={styles.primaryBtn} disabled={busy || !message.trim()}>Send</button>
            <button type="button" className={styles.secondaryBtn} onClick={() => setAskChanges(false)}>Back</button>
          </div>
        </form>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </div>
  );
}

interface PaySettings {
  jazzcashTitle: string;
  jazzcashNumber: string;
  easypaisaTitle: string;
  easypaisaNumber: string;
  bankName: string;
  bankTitle: string;
  bankAccount: string;
  bankIban: string;
  paymentNote: string;
}

interface Proof {
  id: string;
  method: string;
  amount: number | null;
  status: string;
  date: string;
}

function CopyLine({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <div className={styles.copyLine}>
      <div>
        <span className={styles.muted}>{label}</span>
        <strong>{value}</strong>
      </div>
      <button
        type="button"
        className={styles.copyBtn}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {}
        }}
      >
        {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

export function PaymentPanel({
  id,
  token,
  total,
  paymentStatus,
  paymentMethod,
  methods,
  settings,
  proofs,
}: {
  id: string;
  token: string;
  total: number;
  paymentStatus: string;
  paymentMethod: string | null;
  methods: { JazzCash: boolean; Easypaisa: boolean; Bank: boolean; COD: boolean };
  settings: PaySettings;
  proofs: Proof[];
}) {
  const router = useRouter();
  const { run, error, setError, busy } = useOrderAction(id, token);
  const online = (['JazzCash', 'Easypaisa', 'Bank'] as const).filter((m) => methods[m]);
  const [method, setMethod] = useState<string>(paymentMethod && paymentMethod !== 'COD' ? paymentMethod : online[0] ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [amount, setAmount] = useState(String(total || ''));
  const [uploading, setUploading] = useState(false);
  const [sent, setSent] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async () => {
    if (!file) return setError('Please choose your payment screenshot.');
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('k', token);
      fd.append('method', method);
      if (amount) fd.append('amount', amount);
      fd.append('image', await compressImage(file));
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}/payment`, { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Upload failed');
      setFile(null);
      setSent(true);
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  if (paymentMethod === 'COD') {
    return (
      <section className={styles.card}>
        <h2 className={styles.h2}>Payment</h2>
        <div className={styles.codBox}>
          <Truck size={22} />
          <p>You&apos;ll pay <strong>{formatRs(total)}</strong> in cash when your order is delivered.</p>
        </div>
        {online.length > 0 && (
          <button className={styles.linkBtn} disabled={busy} onClick={() => run({ action: 'method', method: online[0] })}>
            Pay online instead
          </button>
        )}
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </section>
    );
  }

  return (
    <section className={`${styles.card} ${styles.highlight}`}>
      <h2 className={styles.h2}>Payment · {formatRs(total)}</h2>

      {paymentStatus === 'Proof Submitted' && (
        <p className={styles.infoNote}>We received your screenshot and will confirm it soon.</p>
      )}

      {online.length > 0 ? (
        <>
          <div className={styles.methodTabs} role="tablist">
            {online.map((m) => (
              <button key={m} role="tab" aria-selected={method === m} className={method === m ? styles.methodActive : ''} onClick={() => setMethod(m)}>
                {m === 'Bank' ? 'Bank transfer' : m}
              </button>
            ))}
          </div>

          <div className={styles.accountBox}>
            {method === 'JazzCash' && (
              <>
                <CopyLine label="JazzCash number" value={settings.jazzcashNumber} />
                <CopyLine label="Account name" value={settings.jazzcashTitle} />
              </>
            )}
            {method === 'Easypaisa' && (
              <>
                <CopyLine label="Easypaisa number" value={settings.easypaisaNumber} />
                <CopyLine label="Account name" value={settings.easypaisaTitle} />
              </>
            )}
            {method === 'Bank' && (
              <>
                <CopyLine label="Bank" value={settings.bankName} />
                <CopyLine label="Account title" value={settings.bankTitle} />
                <CopyLine label="Account number" value={settings.bankAccount} />
                <CopyLine label="IBAN" value={settings.bankIban} />
              </>
            )}
            <CopyLine label="Amount" value={String(total)} />
          </div>
          {settings.paymentNote && <p className={styles.muted}>{settings.paymentNote}</p>}

          <div className={styles.uploadBox}>
            <label className={styles.fieldLabel} htmlFor="pay-amount">Amount you sent (Rs.)</label>
            <input id="pay-amount" type="number" inputMode="numeric" min="0" className={styles.input} value={amount} onChange={(e) => setAmount(e.target.value)} />
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); setSent(false); }} />
            <button type="button" className={styles.secondaryBtn} onClick={() => fileRef.current?.click()}>
              <Camera size={18} /> {file ? `Screenshot: ${file.name.slice(0, 24)}` : 'Choose payment screenshot'}
            </button>
            <button type="button" className={styles.primaryBtn} disabled={!file || uploading} onClick={upload}>
              {uploading ? <><Loader2 size={18} className={styles.spin} /> Uploading…</> : 'Send screenshot'}
            </button>
            {sent && <p className={styles.successText}>Screenshot sent. Thank you!</p>}
          </div>
        </>
      ) : (
        <p className={styles.muted}>Message us on WhatsApp for payment details.</p>
      )}

      {methods.COD && (
        <button className={styles.linkBtn} disabled={busy} onClick={() => run({ action: 'method', method: 'COD' })}>
          <Truck size={16} /> I&apos;ll pay cash on delivery instead
        </button>
      )}

      {proofs.length > 0 && (
        <ul className={styles.proofList}>
          {proofs.map((p) => (
            <li key={p.id}>
              <span>{p.date} · {p.method}{p.amount ? ` · ${formatRs(p.amount)}` : ''}</span>
              <span className={p.status === 'Accepted' ? styles.ok : p.status === 'Rejected' ? styles.bad : styles.muted}>
                {p.status === 'Pending' ? 'Checking' : p.status === 'Accepted' ? 'Confirmed' : 'Not received. Please check and resend'}
              </span>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </section>
  );
}

export function AddressBox({ id, token, address, locked }: { id: string; token: string; address: string | null; locked: boolean }) {
  const { run, error, busy } = useOrderAction(id, token);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(address ?? '');

  if (!editing) {
    return (
      <>
        {address ? <p>{address}</p> : <p className={styles.warnText}>No delivery address yet.</p>}
        {!locked && (
          <button className={styles.linkBtn} onClick={() => setEditing(true)}>
            {address ? 'Change address' : 'Add delivery address'}
          </button>
        )}
      </>
    );
  }
  return (
    <form
      className={styles.changesForm}
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run({ action: 'address', address: value })) setEditing(false);
      }}
    >
      <textarea rows={3} maxLength={500} required value={value} onChange={(e) => setValue(e.target.value)} placeholder="House #, street, area" autoComplete="street-address" />
      <div className={styles.row}>
        <button type="submit" className={styles.primaryBtn} disabled={busy || !value.trim()}>Save address</button>
        <button type="button" className={styles.secondaryBtn} onClick={() => setEditing(false)}>Cancel</button>
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </form>
  );
}

export function MessageBox({ id, token }: { id: string; token: string }) {
  const { run, error, busy } = useOrderAction(id, token);
  const [message, setMessage] = useState('');
  return (
    <form
      className={styles.messageForm}
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run({ action: 'message', message })) setMessage('');
      }}
    >
      <input className={styles.input} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write a message to us…" aria-label="Message" />
      <button type="submit" className={styles.primaryBtn} disabled={busy || !message.trim()}>Send</button>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </form>
  );
}

export function CancelOrder({ id, token }: { id: string; token: string }) {
  const { run, error, busy } = useOrderAction(id, token);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className={styles.cancelBox}>
      {confirming ? (
        <>
          <span>Cancel this order?</span>
          <button className={styles.dangerBtn} disabled={busy} onClick={() => run({ action: 'cancel' })}>Yes, cancel</button>
          <button className={styles.secondaryBtn} onClick={() => setConfirming(false)}>No</button>
        </>
      ) : (
        <button className={styles.linkBtn} onClick={() => setConfirming(true)}>Cancel order</button>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </div>
  );
}
