import { prisma } from '@/lib/prisma';

/** Everything the admin can change from the Settings screen. */
export interface SiteSettings {
  jazzcashTitle: string;
  jazzcashNumber: string;
  easypaisaTitle: string;
  easypaisaNumber: string;
  bankName: string;
  bankTitle: string;
  bankAccount: string;
  bankIban: string;
  codEnabled: boolean;
  paymentNote: string;
  turnaroundText: string;
  deliveryNote: string;
}

export const DEFAULT_SETTINGS: SiteSettings = {
  jazzcashTitle: '',
  jazzcashNumber: '',
  easypaisaTitle: '',
  easypaisaNumber: '',
  bankName: '',
  bankTitle: '',
  bankAccount: '',
  bankIban: '',
  codEnabled: true,
  paymentNote: 'After paying, upload a screenshot below so we can confirm it.',
  turnaroundText: 'Most custom pieces take 7–14 days to make.',
  deliveryNote: 'We deliver across Pakistan by courier.',
};

const KEY = 'site';

export async function getSettings(): Promise<SiteSettings> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: KEY } });
    if (!row) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(row.value) };
  } catch (error) {
    console.error('Could not load settings:', error);
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(input: Partial<SiteSettings>): Promise<SiteSettings> {
  const merged: SiteSettings = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[]) {
    const v = input[key];
    if (key === 'codEnabled') {
      merged.codEnabled = typeof v === 'boolean' ? v : DEFAULT_SETTINGS.codEnabled;
    } else if (typeof v === 'string') {
      (merged[key] as string) = v.trim().slice(0, 500);
    }
  }
  const value = JSON.stringify(merged);
  await prisma.setting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
  return merged;
}

/** Which online payment methods have details filled in. */
export function availableMethods(s: SiteSettings) {
  return {
    JazzCash: Boolean(s.jazzcashNumber),
    Easypaisa: Boolean(s.easypaisaNumber),
    Bank: Boolean(s.bankAccount || s.bankIban),
    COD: s.codEnabled,
  };
}
