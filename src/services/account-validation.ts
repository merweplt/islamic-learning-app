export const emailConsentVersion = 'email-content-v1';
export function validAccountEmail(email: string) { return email.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()); }
export function validAccountPassword(password: string) { return password.length >= 10 && password.length <= 128; }
export function validEmailCode(code: string) { return /^\d{6,10}$/.test(code.trim()); }
export function accountError(error: unknown, en = false) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  if (code === 'email_not_confirmed') return en ? 'Verify your email before signing in.' : 'Giriş yapmadan önce e-postanı doğrula.';
  if (code === 'invalid_credentials') return en ? 'Email or password is incorrect.' : 'E-posta veya şifre hatalı.';
  if (code.includes('rate_limit') || code === 'over_request_rate_limit') return en ? 'Too many attempts. Please wait and try again.' : 'Çok fazla deneme yapıldı. Biraz bekleyip yeniden dene.';
  if (code === 'otp_expired' || code === 'otp_disabled') return en ? 'The code is invalid or expired. Request a new code.' : 'Kod geçersiz veya süresi dolmuş. Yeni kod iste.';
  if (code === 'weak_password' || code === 'same_password') return en ? 'Choose a different, stronger password.' : 'Daha güçlü ve farklı bir şifre belirle.';
  return en ? 'The request could not be completed. Check your connection and try again.' : 'İşlem tamamlanamadı. Bağlantını kontrol edip yeniden dene.';
}
