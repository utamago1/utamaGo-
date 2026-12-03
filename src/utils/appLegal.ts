export const APP_NAME = 'UtamaGo!';
export const APP_VERSION = 'v1.0.0';
export const LEGAL_EFFECTIVE_DATE_ID = '2 Desember 2026';
export const LEGAL_EFFECTIVE_DATE_EN = 'December 2, 2026';
export const SUPPORT_EMAIL = 'utamaryan1@gmail.com';
export const PRIVACY_POLICY_PATH = '/privacy-policy';
export const DELETE_ACCOUNT_PATH = '/delete-account';
export const DELETE_CONFIRM_KEYWORD = 'HAPUS';

export type LegalModalTab = 'privacy' | 'terms' | 'delete';

export function isDeleteConfirmationMatch(raw: string): boolean {
  const normalized = raw.trim().toUpperCase();
  return normalized === 'HAPUS' || normalized === 'DELETE';
}
