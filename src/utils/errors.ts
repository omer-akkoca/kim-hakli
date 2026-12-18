// Supabase RPC / Auth hata kodlarını kullanıcıya gösterilecek Türkçe mesajlara çevirir.

const ERROR_MESSAGES: Record<string, string> = {
  // RPC
  AUTH_REQUIRED: 'Bu işlem için giriş yapmalısın.',
  STORY_NOT_FOUND: 'Hikaye bulunamadı.',
  STORY_NOT_UNLOCKED: 'Oy verebilmek için önce hikayenin kilidini açmalısın.',
  ALREADY_VOTED: 'Bu hikayeye zaten oy verdin.',
  INVALID_SIDE: 'Geçersiz bir taraf seçildi.',
  VOTING_CLOSED: 'Bu hikayenin oylaması sona erdi.',
  INSUFFICIENT_CREDIT: 'Bu hikayenin kilidini açmak için yeterli kredin yok.',
  USER_NOT_FOUND: 'Kullanıcı bulunamadı.',
  ACCOUNT_DELETED: 'Bu hesap silinmiş.',

  // Referral
  not_provided: 'Davet kodu girilmedi.',
  referral_already_applied: 'Daha önce bir davet kodu kullandın.',
  referral_window_expired: 'Davet kodu yalnızca kayıttan sonraki 24 saat içinde kullanılabilir.',
  invalid_referral_code: 'Davet kodu geçersiz.',
  self_referral_not_allowed: 'Kendi davet kodunu kullanamazsın.',
  referral_processing_failed: 'Davet kodu işlenirken bir hata oluştu.',

  // Auth
  invalid_credentials: 'E-posta veya şifre hatalı.',
  email_not_confirmed: 'E-posta adresin henüz doğrulanmadı. Lütfen gelen kutunu kontrol et.',
  user_already_exists: 'Bu e-posta adresiyle kayıtlı bir hesap zaten var.',
  email_exists: 'Bu e-posta adresiyle kayıtlı bir hesap zaten var.',
  weak_password: 'Şifre çok zayıf. Daha güçlü bir şifre seç.',
  over_email_send_rate_limit: 'Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar dene.',
  over_request_rate_limit: 'Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar dene.',
  email_provider_disabled: 'E-posta ile giriş şu anda kullanılamıyor.',
  signup_disabled: 'Yeni kayıtlar şu anda kapalı.',
};

const DEFAULT_MESSAGE = 'Bir şeyler yanlış gitti. Lütfen tekrar deneyin.';

/** Bir kod ya da hata nesnesi için Türkçe mesaj döner. */
export const getErrorMessage = (error: unknown, fallback = DEFAULT_MESSAGE): string => {
  if (!error) return fallback;

  if (typeof error === 'string') {
    return ERROR_MESSAGES[error] ?? fallback;
  }

  if (typeof error === 'object') {
    const { code, message } = error as { code?: string; message?: string };

    if (code && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];

    if (message) {
      const trimmed = message.trim();
      if (ERROR_MESSAGES[trimmed]) return ERROR_MESSAGES[trimmed];
      return trimmed;
    }
  }

  return fallback;
};
