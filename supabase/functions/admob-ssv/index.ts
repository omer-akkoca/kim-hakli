import { createClient } from 'npm:@supabase/supabase-js@2';

// AdMob ödüllü reklam Server-Side Verification (SSV) callback'i.
// Belge: https://developers.google.com/admob/android/ssv
//
// AdMob bu URL'ye GET isteği atar. Sorgu parametreleri alfabetik sıradadır ve son iki
// parametre her zaman `signature` ve `key_id`'dir. İmzalanan içerik, `&signature=`
// öncesindeki sorgu metnidir. İmza ECDSA (P-256) + SHA-256, DER kodlu, web-safe base64.
//
// Gizli değer gerekmez: doğrulama Google'ın açık anahtarlarıyla yapılır.
// Bu yüzden verify_jwt = false olarak deploy edilir.

const KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
const KEYS_TTL_MS = 12 * 60 * 60 * 1000; // Google: anahtarlar 24 saatten uzun önbelleklenmemeli.

// Uygulamanın ödüllü reklam birimleri (ad unit ID'nin "/" sonrası kısmı).
const ALLOWED_AD_UNITS = new Set([
  '5613276521', // Android
  '3913182047', // iOS
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type VerifierKey = { keyId: number; base64: string };

let cachedKeys: Map<string, CryptoKey> | null = null;
let cachedAt = 0;

const base64ToBytes = (value: string): Uint8Array => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const loadKeys = async (forceRefresh = false): Promise<Map<string, CryptoKey>> => {
  if (!forceRefresh && cachedKeys && Date.now() - cachedAt < KEYS_TTL_MS) {
    return cachedKeys;
  }

  const response = await fetch(KEYS_URL);
  if (!response.ok) throw new Error(`Verifier keys fetch failed: ${response.status}`);

  const { keys } = (await response.json()) as { keys: VerifierKey[] };
  const map = new Map<string, CryptoKey>();

  for (const key of keys) {
    const cryptoKey = await crypto.subtle.importKey(
      'spki',
      base64ToBytes(key.base64),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    map.set(String(key.keyId), cryptoKey);
  }

  cachedKeys = map;
  cachedAt = Date.now();
  return map;
};

/** DER kodlu ECDSA imzasını WebCrypto'nun beklediği ham r||s (64 bayt) biçimine çevirir. */
const derToRawSignature = (der: Uint8Array): Uint8Array => {
  let offset = 0;
  if (der[offset++] !== 0x30) throw new Error('Invalid DER signature');

  // Uzunluk alanı (kısa ya da uzun biçim)
  let seqLength = der[offset++];
  if (seqLength & 0x80) {
    const lengthBytes = seqLength & 0x7f;
    seqLength = 0;
    for (let i = 0; i < lengthBytes; i++) seqLength = (seqLength << 8) | der[offset++];
  }

  const readInteger = (): Uint8Array => {
    if (der[offset++] !== 0x02) throw new Error('Invalid DER integer');
    const length = der[offset++];
    let value = der.slice(offset, offset + length);
    offset += length;
    // Baştaki işaret baytlarını at, 32 bayta tamamla.
    while (value.length > 32 && value[0] === 0x00) value = value.slice(1);
    if (value.length > 32) throw new Error('Invalid DER integer length');
    const padded = new Uint8Array(32);
    padded.set(value, 32 - value.length);
    return padded;
  };

  const r = readInteger();
  const s = readInteger();
  const raw = new Uint8Array(64);
  raw.set(r, 0);
  raw.set(s, 32);
  return raw;
};

const verifySignature = async (
  signedContent: string,
  signature: string,
  keyId: string,
): Promise<boolean> => {
  let keys = await loadKeys();
  let key = keys.get(keyId);

  // Anahtarlar döndürülmüş olabilir; bilinmeyen key_id'de listeyi yenile.
  if (!key) {
    keys = await loadKeys(true);
    key = keys.get(keyId);
  }
  if (!key) return false;

  let rawSignature: Uint8Array;
  try {
    rawSignature = derToRawSignature(base64ToBytes(signature));
  } catch {
    // Bozuk / sahte imza: geçersiz say (500 dönüp AdMob'u tekrar denemeye zorlama).
    return false;
  }

  return crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    rawSignature,
    new TextEncoder().encode(signedContent),
  );
};

Deno.serve(async (req) => {
  if (req.method !== 'GET') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const url = new URL(req.url);
  const rawQuery = url.search.startsWith('?') ? url.search.slice(1) : url.search;
  const signatureIndex = rawQuery.indexOf('&signature=');

  if (signatureIndex === -1) {
    return new Response('Missing signature', { status: 400 });
  }

  const params = url.searchParams;
  const signature = params.get('signature');
  const keyId = params.get('key_id');

  if (!signature || !keyId) {
    return new Response('Missing signature or key_id', { status: 400 });
  }

  // İmzalanan içerik: "&signature=" öncesindeki sorgu metni (değiştirilmeden).
  // Belge, ham mı yoksa çözülmüş (decoded) metnin mi imzalandığını belirtmiyor; ikisini de dene.
  const rawContent = rawQuery.slice(0, signatureIndex);
  let isValid = false;

  try {
    isValid = await verifySignature(rawContent, signature, keyId);
    if (!isValid) {
      let decodedContent = rawContent;
      try {
        decodedContent = decodeURIComponent(rawContent.replace(/\+/g, ' '));
      } catch {
        // Hatalı yüzde kodlaması: yalnızca ham içerik denenmiş olur.
      }
      if (decodedContent !== rawContent) {
        isValid = await verifySignature(decodedContent, signature, keyId);
      }
    }
  } catch (error) {
    console.error('SSV verification error:', error);
    return new Response('Verification error', { status: 500 });
  }

  if (!isValid) {
    return new Response('Invalid signature', { status: 403 });
  }

  const transactionId = params.get('transaction_id');
  const userId = params.get('user_id');
  const nonce = params.get('custom_data');
  const adUnit = params.get('ad_unit');
  const adNetwork = params.get('ad_network');

  // İmza geçerli ama kullanıcı bilgisi yok (ör. AdMob panelindeki test isteği): kredi verilmez,
  // AdMob'un tekrar denememesi için 200 dönülür.
  if (!transactionId || !userId || !UUID_REGEX.test(userId)) {
    return Response.json({ status: 'ignored', reason: 'missing_user' });
  }

  if (adUnit && !ALLOWED_AD_UNITS.has(adUnit)) {
    return Response.json({ status: 'ignored', reason: 'unknown_ad_unit' });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const { data, error } = await supabase.rpc('grant_ssv_ad_reward', {
    p_transaction_id: transactionId,
    p_user_id: userId,
    p_nonce: nonce,
    p_ad_unit: adUnit,
    p_ad_network: adNetwork,
  });

  if (error) {
    console.error('grant_ssv_ad_reward error:', error.message);
    // 500 → AdMob kısa süre içinde tekrar dener; transaction_id tekilliği çift krediyi önler.
    return new Response('Reward grant failed', { status: 500 });
  }

  return Response.json(data);
});
