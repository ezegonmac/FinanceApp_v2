// AUT-008 Emails are stored trimmed and in lowercase.
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
