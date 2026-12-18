# Kim Haklı? — Kod ve Backend Analizi

**Tarih:** 17 Aralık 2026
**Kapsam:** `src/` altındaki tüm uygulama kodu (~11 bin satır), `supabase/functions`, `plugins`, `targets`, config dosyaları ve canlı Supabase projesi `kim-hakli` (`uqvxwlvmhnnqxpdcoswb`): RPC fonksiyonları, RLS politikaları, tablo/kolon yetkileri, trigger'lar ve Supabase güvenlik denetimi (advisor).

Durum etiketleri: ✅ **Düzeltildi** · 📝 **Belgelendi, değiştirilmedi** (ürün kararı veya manuel adım gerekiyor)

---

## 1. Özet

| Kategori                                            | Bulgu | Düzeltilen |
| --------------------------------------------------- | ----- | ---------- |
| 🔴 Kritik güvenlik açığı (S1–S6)                    | 6     | 6          |
| 🟠 Hatalı davranış (B1–B30)                         | 30    | 30         |
| ⚪ Temizlik / yazım / tutarlılık                    | 25+   | Tamamı     |
| 📝 Ürün kararı veya manuel adım gerektiren (D1–D11) | 11    | Belgelendi |

**En önemli 5 bulgu (hepsi düzeltildi):**

1. Herhangi bir kullanıcı `users` tablosunda kendi `role` alanını `admin` yapabiliyordu (yetki yükseltme).
2. Kullanıcılar `user_unlocked_stories` tablosuna doğrudan satır ekleyerek hikayeleri bedava açabiliyordu.
3. `story_votes` tablosuna başkası adına ve kilit açmadan oy eklenebiliyordu.
4. Giriş yapmamış biri bile herhangi bir kullanıcının oy geçmişini ve açtığı hikayeleri okuyabiliyordu.
5. Profil fotoğrafı veritabanına hiç kaydedilmiyordu (`p_should_update_avatar` gönderilmiyordu).

**Doğrulama:**

- `npx tsc --noEmit` → 0 hata
- `npx expo lint` → 0 hata. Kalan 22 uyarının hepsi otomatik üretilmiş gluestack dosyalarında (`components/ui`).
- Supabase: rol taklidiyle yazma denemeleri yapıldı ve açıkların kapandığı doğrulandı. Güvenlik denetiminde anon'un çalıştırabildiği SECURITY DEFINER fonksiyon sayısı 28 → 4 (kalan 4'ü misafirlerin bilinçli olarak erişmesi gereken uç noktalar).

---

## 2. Uygulama akışı

```
_layout (Provider zinciri)
 Redux → React Query → Theme → Gluestack → Modal → Toast → Auth → AppInitializer → NotificationObserver
        │
        ▼
AppInitializer: font + app_config + tema + onboarding bayrağı + ağ durumu hazır olana kadar Splash
        │
        ▼
index.tsx (yönlendirme zinciri)
  onboarding görülmedi ──────────────► /onboarding ──► (Başla) ──► /
  oturum yok ────────────────────────► /home (misafir)
  referral_source boş ───────────────► /referral_source ──► /
  full_name veya gender boş ─────────► /complete_profile ──► /
  aksi halde ────────────────────────► /home
```

**Giriş:** `/auth/login` → Google / Apple / **E-posta** (yeni) / Misafir. Başarılı girişte `replace('/')` yapılır ve yönlendirme zinciri profil tamamlama adımlarını yönetir.
✅ _Önceden:_ Oturum açıldıktan sonra profil yüklenmeye başlamadan `index` ekranı `authLoading=false, user=null` görüp kullanıcıyı `/home`'a gönderebiliyordu (yarış durumu). Bu yüzden yeni kullanıcılar referral/profil adımlarını atlayabiliyordu. Artık yeni bir oturum geldiği anda `authLoading=true` set ediliyor.

**Hikaye akışı:** Home/Keşfet/Arama → `/story/[id]` (detay, `get_story_access`) → _Kilidi Aç_ (`unlock_story`) → `/story/read/[id]` (sahneler) → _Oy Ver_ → `/story/vote/[id]` (`vote_story`) → `/story/voteResult/[id]`.

**Günlük oylama:** Ana sayfada kapanan bir hikaye varsa `/daily_vote` sayfası açılır (`get_closing_story`).

**Bildirim & deep link:**

- Bildirime dokunulunca `/story/[id]` açılır.
- `kimhakli.tr/invite/:ref` → kod store'a yazılır → login ekranı açılır → profil tamamlamada kod otomatik doldurulur.

**Kredi:** Oy verme (`vote_prize`), reklam izleme (`claim_ad_reward`, günde 10) ve davet (+100). Gösterilen bakiye `credit_transactions` tablosunun toplamıdır (`get_my_total_credits`).

**Çıkış / hesap silme:**

- ✅ Çıkışta bu cihazın push token'ı pasifleştiriliyor ve kullanıcıya özel önbellek temizleniyor.
- ✅ Hesap silme (soft delete) artık kullanıcının tüm push token'larını da pasifleştiriyor.

---

## 3. Güvenlik bulguları (Supabase) — 🔴

Tüm düzeltmeler tek migration ile canlıya uygulandı: [supabase/migrations/20261217000000_security_hardening_and_fixes.sql](supabase/migrations/20261217000000_security_hardening_and_fixes.sql). Değişiklikler geriye uyumludur: RPC imzaları korundu, eski sürümlerin gönderdiği parametreler yok sayılıyor.

| #   | Bulgu                                                                                                                                                                                                               | Etki                                                                                                                                                                    | Durum                                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | `users` UPDATE/INSERT politikası yalnızca `auth.uid() = id` kontrol ediyordu; kolon kısıtı yoktu.                                                                                                                   | Kullanıcı REST üzerinden `role='admin'` yapıp hikayeleri, `app_config`'i ve diğer verileri değiştirebilirdi; `credit_count` ve `status` alanlarını da değiştirebilirdi. | ✅ Kolon bazlı yetki: INSERT yalnızca `id, email, full_name, avatar_url, provider, updated_at, platform`; UPDATE yalnızca `referral_source, updated_at, platform`. Tekrarlanan politika silindi.                 |
| S2  | `user_unlocked_stories` INSERT politikası kullanıcının kendi satırını eklemesine izin veriyordu.                                                                                                                    | `unlock_story` atlanarak ücretli hikayeler bedava açılabilirdi.                                                                                                         | ✅ INSERT yalnızca admin'e açık; kilit sadece RPC ile açılıyor.                                                                                                                                                  |
| S3  | `story_votes` INSERT politikası `user_id` kontrol etmiyordu.                                                                                                                                                        | Başkası adına ve kilit açmadan oy eklenebilirdi.                                                                                                                        | ✅ Politika kaldırıldı ve yazma yetkileri alındı; oy yalnızca `vote_story` ile verilebiliyor.                                                                                                                    |
| S4  | `get_user_vote_history(p_user_id)` / `get_user_unlocked_stories(p_user_id)` SECURITY DEFINER'dı ve anon tarafından çalıştırılabiliyordu.                                                                            | Herkes herkesin oy geçmişini ve açtığı hikayeleri okuyabilirdi.                                                                                                         | ✅ Artık `auth.uid()` kullanılıyor (parametre yok sayılıyor), `search_path` sabitlendi, anon'a kapatıldı.                                                                                                        |
| S5  | Eski `apply_referral_code` 24 saat penceresini kontrol etmiyordu. Eski `get_leaderboard` tüm kullanıcıların `credit_count` değerini açık veriyordu. `register_push_token` var olmayan bir kolona yazıyordu (bozuk). | Sınırsız davet ödülü üretilebilir ve veri sızabilirdi.                                                                                                                  | ✅ Üçünün de `EXECUTE` yetkisi alındı.                                                                                                                                                                           |
| S6  | 28 SECURITY DEFINER fonksiyon (trigger fonksiyonları dahil) anon tarafından çağrılabiliyordu; anon'un `users`, `credit_transactions`, `push_tokens` vb. tablolarda tam yetkisi vardı.                               | Saldırı yüzeyi gereksiz genişti.                                                                                                                                        | ✅ Kullanıcıya özel fonksiyonlar yalnızca `authenticated`'a açık; misafire yalnızca `get_home_stories`, `get_closing_story`, `get_story_vote_results`, `get_most_voted_stories`. Anon'un tablo yetkileri alındı. |

> **Sonradan düzeltilen yan etki:** S6'da anon'un `users` üzerindeki `SELECT` yetkisi de alınmıştı. `story_categories`'in misafir okuma politikası `users` tablosuna alt sorgu yaptığı için misafirlerde Keşfet listesi ve hikaye detayındaki kategoriler boş geliyordu. Anon'a yalnızca `SELECT` geri verildi; `users`'ta anon politikası olmadığından RLS hiçbir satır göstermiyor (doğrulandı: anon için 0 satır).

**Doğrulama (rol taklidiyle, değişiklikler geri alındı):**

- `update users set role='admin'` → `permission denied`
- `update users set referral_source=…` → başarılı
- `insert into user_unlocked_stories` → RLS ihlali
- `get_user_vote_history('<başka id>')` → yalnızca çağıranın kendi verisi

---

## 4. Hatalı davranışlar (bug) — 🟠

### Kimlik doğrulama & profil

| #   | Bulgu                                                                                                                                                                                                                                          | Dosya                                                                                                              | Durum                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| B1  | Giriş sonrası yarış durumu: yeni kullanıcı profil adımlarını atlayabiliyordu (bkz. Bölüm 2).                                                                                                                                                   | [authSlice.ts](src/store/slices/authSlice.ts), [AuthProvider.tsx](src/providers/AuthProvider.tsx)                  | ✅                                                                           |
| B2  | `getProfile` hataları yutup `null` dönüyordu. Ağ hatasında `createUser` çağrılıyor, o da `upsert(ignoreDuplicates).single()` yüzünden hata atıyordu ("Profil Bilgileri Alınamadı"). Profil okuma da yanlışlıkla `useMutation` ile yapılıyordu. | [services/profile.ts](src/services/profile.ts), [services/auth.ts](src/services/auth.ts)                           | ✅ `maybeSingle()`; gerçek hatalar fırlatılıyor; satır zaten varsa okunuyor. |
| B3  | **Profil fotoğrafı DB'ye kaydedilmiyordu**: `complete_profile`'a `p_should_update_avatar` gönderilmiyordu (varsayılanı `false`).                                                                                                               | [services/profile.ts](src/services/profile.ts)                                                                     | ✅                                                                           |
| B4  | Davet kodu sonuçları (`referral_window_expired` vb.) kullanıcıya ham kod olarak gösteriliyordu.                                                                                                                                                | [ProfileSettings.tsx](src/components/profile/ProfileSettings.tsx)                                                  | ✅ Türkçe mesaj eşleme ([utils/errors.ts](src/utils/errors.ts))              |
| B5  | Davet linkiyle gelen kod, uygulanamadığında bile (gizli alanda) gönderiliyor ve hata toast'ı çıkarıyordu; geçersiz bir kod formu kilitleyip _Kaydet_ butonunu pasif bırakabiliyordu.                                                           | [ProfileSettings.tsx](src/components/profile/ProfileSettings.tsx)                                                  | ✅                                                                           |
| B6  | Panodan yapıştırılan davet kodu doğrulanmıyordu (`isValid` güncellenmiyordu).                                                                                                                                                                  | aynı                                                                                                               | ✅ `shouldValidate`, trim ve büyük harfe çevirme                             |
| B7  | Çıkışta push token pasifleştirilmiyordu (cihaz bildirim almaya devam ediyordu) ve önceki kullanıcının önbelleği kalıyordu.                                                                                                                     | [services/auth.ts](src/services/auth.ts), [actions/auth.ts](src/actions/auth.ts)                                   | ✅                                                                           |
| B8  | Push token doğrudan upsert ediliyordu; token başka bir kullanıcıya aitse RLS'e takılıyordu (aynı cihazda hesap değiştirme). Ayrıca `catch { throw }` setTimeout içinde yakalanmayan bir promise hatası üretiyordu.                             | [services/notifications.ts](src/services/notifications.ts), [AppInitializer.tsx](src/providers/AppInitializer.tsx) | ✅ Yeni `save_push_token` / `deactivate_push_token` RPC'leri                 |
| B9  | E-posta ile giriş yarım kalmıştı: submit yoktu, ekran Stack'e kayıtlı değildi, şema aslında kayıt şemasıydı.                                                                                                                                   | [withEmail.tsx](src/app/auth/withEmail.tsx)                                                                        | ✅ Giriş/Kayıt sekmeli form, doğrulama mesajı desteği                        |
| B10 | Hesap silme ve çıkış hatası sessizce yutuluyordu.                                                                                                                                                                                              | [DeleteAccountCard.tsx](src/components/settings/DeleteAccountCard.tsx)                                             | ✅                                                                           |

### Hikaye / oy akışı

| #   | Bulgu                                                                                                                                                                                                                       | Dosya                                                                 | Durum                                                                      |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| B11 | **Oy sonrası oy geçmişi güncellenmiyordu**: `voteKeys.voteHistory()` userId olmadan çağrıldığı için gerçek sorgu anahtarıyla eşleşmiyordu. İstatistikler, ana sayfa ve sıralama da güncellenmiyordu.                        | [actions/story.ts](src/actions/story.ts)                              | ✅ Invalidate işlemleri `useVoteStory` / `useUnlockStory` içinde toplandı. |
| B12 | Sonuç ekranı yalnızca istatistikleri bekliyordu; hikaye yüklenirken "Sonuçlar Yüklenemedi" ekranı bir an görünüyordu. `!stats` kontrolü hiçbir zaman true olmuyordu.                                                        | [voteResult/[id].tsx](src/app/story/voteResult/[id].tsx)              | ✅                                                                         |
| B13 | Sonuç ekranına her girişte (oy geçmişinden bile) mağaza değerlendirmesi isteniyordu.                                                                                                                                        | aynı                                                                  | ✅ Yalnızca oy verdikten hemen sonra (`justVoted`)                         |
| B14 | Oy ekranında hata durumu hiç gösterilmiyordu (`!sides` hiçbir zaman true değildi), boş carousel kalıyordu.                                                                                                                  | [vote/[id].tsx](src/app/story/vote/[id].tsx)                          | ✅                                                                         |
| B15 | Kilit açmada `success:false` durumunda geri bildirim yoktu; kredi istemcide tahmini olarak düşülüyordu.                                                                                                                     | [DetailActionButton.tsx](src/components/story/DetailActionButton.tsx) | ✅ Bakiye sunucudan yeniden okunuyor; hata mesajları Türkçe                |
| B16 | `get_closing_story` boş sonuçta `.single()` hatası veriyordu (3 kez tekrar deniyordu); `staleTime: Infinity` olduğu için hiç tazelenmiyordu.                                                                                | [services/story.ts](src/services/story.ts)                            | ✅ `maybeSingle()`, 5 dk                                                   |
| B17 | `get_user_unlocked_stories` yalnızca `published` hikayeleri döndürüyordu; kapanan ve tamamlanan hikayeler "Kilidi Açılanlar" listesinden kayboluyordu.                                                                      | DB                                                                    | ✅                                                                         |
| B18 | `vote_story` hikaye durumunu kontrol etmiyordu; tamamlanmış hikayeye oy verilebiliyordu.                                                                                                                                    | DB                                                                    | ✅ `VOTING_CLOSED`                                                         |
| B19 | Oy carousel'ında animasyon aralığı `ITEM_WIDTH + 16` ile hesaplanıyordu ama kartlar arasında boşluk yoktu; sonraki kartlarda ölçek ve opaklık kayıyordu. `keyExtractor` tekrar edebilen `avatar_path` alanını kullanıyordu. | [VoteSidesCarousel.tsx](src/components/vote/VoteSidesCarousel.tsx)    | ✅                                                                         |

### Keşfet / sıralama / genel

| #   | Bulgu                                                                                                                                                                                                                        | Dosya                                                                                                                                                    | Durum                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| B20 | Aktif filtre rozetine tekrar basınca seçim kaldırılamıyordu (`onPress` verilmemişti). Çekmecenin yerel state'i uygulanan filtrelerle senkron değildi. _Temizle_ `creditFilter: undefined` gönderiyordu (varsayılan `'all'`). | [DiscoverFilterBadge.tsx](src/components/discover/DiscoverFilterBadge.tsx), [DiscoverFilterDrawer.tsx](src/components/discover/DiscoverFilterDrawer.tsx) | ✅                                           |
| B21 | Aylık sıralama başlığı küçük harfle başlıyordu ("aralık Ayının Haklıları").                                                                                                                                                  | [MonthlyLeaderboard.tsx](src/components/leaderboard/MonthlyLeaderboard.tsx)                                                                              | ✅                                           |
| B22 | Her `useRewardedAd` kullanımı ayrı bir reklam örneği yaratıyordu (profil + iki sıralama sekmesi aynı anda reklam yüklüyordu).                                                                                                | [useRewardedAd.ts](src/hooks/useRewardedAd.ts)                                                                                                           | ✅ Uygulama genelinde tek örnek              |
| B23 | Sıralama sorgu anahtarında `total_credits` vardı; her kredi değişiminde yeni bir sorgu açılıyordu.                                                                                                                           | [actions/app.ts](src/actions/app.ts)                                                                                                                     | ✅                                           |
| B24 | Tema: `loading` başlangıçta `false` olduğu için splash koşulu işe yaramıyordu. NativeWind/gluestack renk şeması uygulama temasıyla senkron değildi. `userInterfaceStyle: 'light'` ayarlıydı.                                 | [ThemeProvider.tsx](src/providers/ThemeProvider.tsx), [app.config.js](app.config.js)                                                                     | ✅                                           |
| B25 | `ToastProvider`, `AppAlert` ve `CreditBadge`'de `useMemo` bağımlılıkları eksikti; tema değişince eski renkler kalıyordu. ESLint'te `exhaustive-deps` kapalı olduğu için bu hata sınıfı görünmüyordu.                         | ilgili dosyalar, [eslint.config.js](eslint.config.js)                                                                                                    | ✅ Kural `warn` yapıldı, uyarılar giderildi. |
| B26 | `AppText` ve `AppIconButton` varsayılan rengi `black` idi (koyu temada görünmüyordu). `className` verilmediğinde sınıf listesine `"undefined"` yazılıyordu.                                                                  | [AppText.tsx](src/components/ui/AppText.tsx), [AppButtons.tsx](src/components/ui/AppButtons.tsx), [AppCard.tsx](src/components/ui/AppCard.tsx)           | ✅                                           |
| B27 | Güncelleme modalı, `appConfig` referansı her değiştiğinde modal kuyruğuna yeniden eklenebiliyordu.                                                                                                                           | [AppInitializer.tsx](src/providers/AppInitializer.tsx)                                                                                                   | ✅                                           |
| B28 | Arama, `%` ve `_` karakterlerini joker olarak yorumluyordu.                                                                                                                                                                  | [services/story.ts](src/services/story.ts)                                                                                                               | ✅                                           |
| B29 | Kaydetme işlemi başarısız olunca kullanıcıya bilgi verilmiyordu.                                                                                                                                                             | [useBookmark.ts](src/hooks/useBookmark.ts)                                                                                                               | ✅                                           |
| B30 | Apple butonunda çift tıklama engeli yoktu.                                                                                                                                                                                   | [AppleLoginButton.tsx](src/components/auth/AppleLoginButton.tsx)                                                                                         | ✅                                           |

---

## 5. Temizlik — ⚪ (tamamı yapıldı)

**Silinen ölü kod:**

- `RewardProvider`, `RewardContext`, `useReward` (`showReward` hiç çağrılmıyordu)
- `LoginHeader`, `src/styles/` (`getCommonStyles`), `utils/leaderboard.ts`
- `getSession`, `setBookmarkLoading`/`bookmarkLoading`, `decreaseCredit`
- `ILeaderBoardUser`, `ILeaderBoardProfile`, `IVotedSide`, `leaderBoardPeriod`, `GetProfileParams`, `SavePushTokenParams`
- `STORAGE_KEYS.LANGUAGE`, `IAppConfig`'deki kullanılmayan alanlar
- `login.tsx`'teki kullanılmayan `ref`, profildeki yorum satırına alınmış blok, `i18n.ts`'teki kullanılmayan import
- `.firebaserc`, `firebase.json`, `.env.example`'daki Firebase değişkenleri, `tsconfig`'teki `@firebase/auth` path'i

**Yazım / isimlendirme:**

- `useAppleSingIn` → `useAppleSignIn`
- `categortyCode` → `categoryCode`
- `ProfilAvatar.tsx` → `ProfileAvatar.tsx`
- `!!!x` → `!x`
- `Türkiye\'nin` gereksiz kaçışı
- `.gitignore`'da "enviremont" yazımı ve eksik satır sonu
- `HomeSkeleton` başlığı gerçek başlıkla aynı yapıldı
- Login'deki `onSuccess` adlı misafir butonu → `continueAsGuest`
- `runWithAuthLoading` ve boş `finally` kaldırıldı

**Tutarlılık:**

- "puan" / "kredi" karışıklığı → her yerde "kredi"
- Sliders'taki sabit değerler (`+100`, `%5`, `10 reklam`, `22:00`) → [constants/values.ts](src/constants/values.ts)
- Sabit URL'ler (destek, kullanım şartları, gizlilik) → sabitler
- `profileKeys` içindeki `'user'`/`'users'` birleştirildi
- `useDispatch` → `useAppDispatch`, `navigate` → `push`
- Literal RPC adları (`get_closing_story`, `get_user_story_stats`) → sabitler
- Leaderboard servisleri ve avatar seçimi tekrarı → tek yardımcı
- Cinsiyet kartları → tek bileşen

**Bağımlılık ve config:**

- `expo-file-system` import ediliyordu ama `package.json`'da yoktu → eklendi
- `tsconfig` artık `supabase/functions`'ı (Deno) hariç tutuyor; önceden 12 sahte `tsc` hatası üretiyordu
- ESLint `android/`, `ios/` ve `supabase/functions/` klasörlerini yok sayıyor

> Not: `react-aria`, `react-stately` ve `tailwind-variants` doğrudan kullanılmıyor ama gluestack'in peer bağımlılıkları olduğu için **kaldırılmadı**.

---

## 6. Belgelenen, değiştirilmeyenler — 📝

| #   | Konu                                               | Açıklama / öneri                                                                                                                                                                                                                                                           |
| --- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **Kredi ekonomisi tutarsızlığı**                   | ✅ Düzeltildi (Bölüm 9.1). Tek defter: bakiye, harcama ve sıralama artık hepsi `credit_transactions` üzerinden.                                                                                                                                                            |
| D2  | **Reklam ödülü doğrulaması**                       | ✅ SSV altyapısı kuruldu (Bölüm 9.2). Devreye alma için AdMob'da callback URL'si ayarlanıp `app_config.ad_ssv_enabled` açılmalı; ardından eski `claim_ad_reward` kapatılmalı (Bölüm 10.2).                                                                                 |
| D3  | **Leaked password protection**                     | E-posta ile giriş açıldığı için Supabase Dashboard → Authentication → Password Security üzerinden açılmalı (MCP ile açılamıyor). Pro plan gerektiriyor; Pro'ya geçişe kadar ertelendi.                                                                                     |
| D4  | **E-posta sağlayıcısı**                            | Dashboard → Authentication → Providers → Email açık olmalı. "Confirm email" açıksa uygulama kayıttan sonra "e-postanı doğrula" mesajı gösterir; doğrulama bağlantısı Supabase'deki _Site URL_'e yönlenir. Şifre sıfırlama akışı eklenmedi (deep link işlemesi gerektirir). |
| D5  | **Eski uygulama sürümleri**                        | Eski sürümler `get_leaderboard` veya `apply_referral_code` çağırıyorsa artık yetki hatası alır (mevcut sürüm bunları kullanmıyor). Gerekirse `app_config.android_version` / `ios_version` yükseltilerek güncelleme zorunlu kılınabilir.                                    |
| D6  | **Aylık ödül pop-up'ı**                            | Kullanıcı kararıyla her açılışta gösterilmeye devam ediyor.                                                                                                                                                                                                                |
| D7  | **Misafirlere daily_vote**                         | Kapanan hikaye sayfası misafirlere her soğuk açılışta gösteriliyor (mevcut tasarım).                                                                                                                                                                                       |
| D8  | `user_referrals` ve `push_notification_broadcasts` | RLS açık ama politika yok. Bu bilinçli: tablolara yalnızca SECURITY DEFINER fonksiyonlar ve service role erişiyor.                                                                                                                                                         |
| D9  | `notification-cover` edge function                 | Herkese açık bir görüntü dönüştürme uç noktası; maliyet açısından izlenmeli.                                                                                                                                                                                               |
| D10 | `RewardAnimation` (lottie) asset'i                 | Ödül overlay'i kaldırıldığı için artık kullanılmıyor; asset dosyası silinmedi.                                                                                                                                                                                             |
| D11 | i18n                                               | `i18next` kurulu ama hiçbir yerde `t()` kullanılmıyor; tüm metinler Türkçe ve sabit. İleride çoklu dil gerekirse altyapı hazır.                                                                                                                                            |

---

## 7. Manuel test listesi

1. Yeni hesapla Google, Apple ve e-posta ile kayıt ol → referral_source → complete_profile ekranları sırayla gelmeli.
2. Profil fotoğrafı yükle → uygulamayı kapat/aç → fotoğraf kalmalı.
3. Davet linkiyle (`kimhakli.tr/invite/KOD`) gel → kayıt ol → kod otomatik dolmalı ve uygulanmalı.
4. Hikaye aç → oku → oy ver → sonuç ekranı → _Oy Geçmişim_ listesi anında güncel olmalı.
5. Tamamlanmış bir hikayede oy verilememeli; sonuçlar görüntülenebilmeli.
6. Keşfet filtresi: seçili rozete tekrar basınca seçim kalkmalı; _Temizle_ her şeyi sıfırlamalı.
7. Çıkış yap → bu cihaza bildirim gelmemeli; tekrar giriş yapınca bildirimler geri gelmeli.
8. Hesabı sil → hesap "silindi" modalı göstermeli; bildirimler durmalı.
9. Tema değiştir → toast, uyarı ve rozet renkleri yeni temaya uymalı.

---

## 8. Reklam kurulumu denetimi (ek)

| #   | Bulgu                                                                                                                                                                                           | Durum                                                                                                                                                                                                                                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | `mobileAds().initialize()` hiç çağrılmıyordu; Unity mediation adaptörleri düzgün başlatılmadan reklam isteniyordu.                                                                              | ✅ [services/ads.ts](src/services/ads.ts) — tek seferlik başlatma                                                                                                                                                                                                                              |
| A2  | Kullanıcı onayı (Google UMP / GDPR) akışı yoktu; AB/İngiltere kullanıcılarına onaysız reklam isteniyordu. "Gizlilik tercihleri" girişi de yoktu.                                                | ✅ `AdsConsent.gatherConsent()` → sonra SDK başlatma; tüm reklamlar onaydan sonra yükleniyor. Gerekli olduğunda Ayarlar'da "Reklam Gizlilik Tercihleri" gösteriliyor.                                                                                                                          |
| A3  | Geliştirme ortamında ödüllü reklam **gerçek reklam birimini** kullanıyordu (banner/native test ID kullanıyordu). Kendi gerçek reklamlarına tıklamak AdMob politikası ihlalidir.                 | ✅ `__DEV__` → `TestIds.REWARDED`                                                                                                                                                                                                                                                              |
| A4  | Kaydırılabilir içerik içindeki inline adaptive banner'larda `collapsible` kullanılıyordu (ana sayfa, sonuç ekranı). Collapsible banner yalnızca ekrana sabitlenmiş banner'larda kullanılabilir. | ✅ Kaldırıldı                                                                                                                                                                                                                                                                                  |
| A5  | Keşfet native reklamları liste sanallaştırması yüzünden her kaydırmada yok edilip yeniden isteniyordu (gereksiz istek, düşük gösterim oranı).                                                   | ✅ Slot başına önbellek                                                                                                                                                                                                                                                                        |
| A6  | `app-ads.txt` dosyasında Unity Ads (`unity3d.com`) satırı yok.                                                                                                                                  | 📝 Unity panelinden alınacak satır eklenmeli                                                                                                                                                                                                                                                   |
| A7  | iOS: `NSUserTrackingUsageDescription` (ATT) ve `SKAdNetworkItems` tanımlı değildi; IDFA kullanılamıyor ve kampanya atfı yapılamıyordu (gelir kaybı).                                            | ✅ Google'ın resmi listesindeki 50 SKAdNetwork kimliği (Google + Unity dahil) ve ATT açıklama metni [app.config.js](app.config.js)'e eklendi. ATT izni onay akışından sonra soruluyor (`expo-tracking-transparency`).                                                                          |
| A8  | UMP onay mesajı AdMob konsolunda (Privacy & messaging) yayınlanmazsa onay formu gösterilmez.                                                                                                    | ✅ AB tüzüğü mesajı iOS + Android için yayında (TR + 1 dil, "İzin vermeyin" açık). Reklam iş ortakları "en çok tercih edilenler" (198), Unity Ads (IAB 1549) dahil. Gizlilik URL'si (kimhakli.tr/privacy-policy) iki uygulamada da doğru. Onay kodu (`ads.ts`) henüz bir sürümle yayınlanmadı. |
| A9  | Unity adaptörü 4.17.0.0 ile GMA SDK (iOS 13.1.0 / Android 25.0.0) uyumu doğrulanmalı.                                                                                                           | 🔄 Ad Inspector ile kontrol edildi (Android, 17.12.2026): adaptör GMA 25.0.0 ile yükleniyor (sürüm uyumsuzluğu bulgusu yok) ama Unity SDK başlatılamıyor (`Code 301`, `INTERNAL_ERROR`). Neden araştırılıyor; ayrıntı Bölüm 10'daki madde.                                                     |

---

## 9. Kredi ekonomisi ve ödüllü reklam doğrulaması

### 9.1 Kredi ekonomisi: tek defter

**Sorun:** Gösterilen bakiye `credit_transactions` toplamıydı (oy, reklam, davet ödülleri buraya yazılıyor). Ama `unlock_story` harcamayı ayrı bir alandan (`users.credit_count`) yapıyordu ve bu alanı neredeyse yalnızca davet ödülü artırıyordu. Sonuç olarak kullanıcının gördüğü bakiye ile harcayabildiği bakiye farklıydı.

**Çözüm** ([supabase/migrations/20261217020000_unify_credit_ledger.sql](supabase/migrations/20261217020000_unify_credit_ledger.sql), canlıya uygulandı):

- **Bakiye:** `sum(credit_transactions.earned_credit)` (`get_my_total_credits` değişmedi).
- **Harcama:** `unlock_story` bakiyeyi defterden hesaplıyor ve negatif bir `story_unlock` kaydı yazıyor. Eşzamanlı isteklerde çift harcamayı önlemek için kullanıcı satırı kilitleniyor. Ücretsiz hikayeler ve adminler için kayıt yazılmıyor. Dönen `remaining_credit` artık gösterilen bakiyeyle aynı; uygulama bakiyeyi buradan anında güncelliyor.
- **Sıralama:** Genel ve aylık sıralama yalnızca kazanılan kredileri sayıyor; harcamalar "haklılık" puanını düşürmüyor. Genel sıralama da artık aylık gibi yalnızca `user` rolündeki aktif hesapları gösteriyor (önceden admin hesapları da listeleniyordu).
- **Davet ödülü:** Yalnızca deftere yazılıyor.
- **`users.credit_count`:** Kullanılmıyor (kolon geriye uyumluluk için duruyor, açıklaması güncellendi).

**Doğrulama:**

- Canlı veride eski alan hiçbir kullanıcıda defterdekinden büyük değil (424 kullanıcının 200'ünde eşit, kalanında daha düşük). Geçişte kimse kredi kaybetmedi.
- Simülasyon (geri alındı): 5 kredilik hikaye açıldı; bakiye 262'den 257'ye düştü, sıralama puanı 262'de kaldı. Aynı hikaye tekrar açılınca kredi düşmedi. Bakiyeden pahalı bir hikaye `INSUFFICIENT_CREDIT` verdi.
- Eski uygulama sürümleri de doğru çalışıyor: önceden yaptıkları istemci tarafındaki kredi düşümü artık sunucuyla tutarlı.

### 9.2 Ödüllü reklam Server-Side Verification (SSV)

**Amaç:** Reklam ödülü artık istemcinin "kredi ver" isteğiyle değil, AdMob'un imzalı sunucu callback'iyle veriliyor. Böylece reklam izlemeden kredi almak mümkün olmuyor.

**Akış:**

1. Uygulama her reklamı **kullanıcı kimliği** ve **tek kullanımlık nonce** (`custom_data`) ile yükler ([useRewardedAd.ts](src/hooks/useRewardedAd.ts)).
2. Kullanıcı ödülü kazanınca AdMob, [`admob-ssv`](supabase/functions/admob-ssv/index.ts) edge function'ına imzalı bir GET isteği atar.
3. Fonksiyon imzayı Google'ın açık anahtarlarıyla doğrular (`www.gstatic.com/admob/reward/verifier-keys.json`; ECDSA P-256 + SHA-256; anahtarlar en fazla 12 saat önbelleklenir; bilinmeyen `key_id` gelirse liste yenilenir). Yalnızca uygulamanın ödüllü reklam birimlerinden gelen callback'leri kabul eder.
4. `grant_ssv_ad_reward` (yalnızca service_role çağırabilir):
   - aynı `transaction_id` daha önce işlendiyse tekrar kredi vermez (AdMob 5 kez yeniden deneyebilir),
   - günlük 10 limitini uygular (`claim_ad_reward` ile ortak sayaç),
   - krediyi `credit_transactions`'a yazar ve sonucu `ad_reward_events`'e kaydeder.
5. Uygulama `get_ad_reward_status(nonce)` ile sonucu en fazla 15 saniye sorgular ve toast gösterir. Callback gecikirse "Ödülün işleniyor" der, bakiyeyi sonra yeniden okur.

**Güvenli geçiş:** `app_config.ad_ssv_enabled` (varsayılan `false`) açılana kadar uygulama eski `claim_ad_reward` akışını kullanır. Geliştirme build'leri test reklam birimi kullandığı için (AdMob test reklamlarında SSV callback'i göndermez) her zaman eski akışı kullanır.

**Yapılan doğrulamalar:**

- İmza doğrulama mantığı 300 rastgele ECDSA imzasıyla test edildi: geçerli imzaların hepsi kabul edildi, değiştirilmiş içeriklerin hepsi reddedildi.
- Canlı uç nokta: imzasız istek → 400; sahte, bozuk veya bilinmeyen anahtarlı imza → 403 (Google anahtarlarının sunucuda indirilip içe aktarıldığı doğrulandı).
- `grant_ssv_ad_reward`: ilk çağrı `credited`; aynı `transaction_id` ile ikinci çağrı `duplicate: true` döndü ve yalnızca 1 kredi kaydı oluştu (test geri alındı).
- ⚠️ Gerçek bir AdMob callback'iyle uçtan uca test **henüz yapılmadı**. Bölüm 10.2'deki 6. adımda production build ile doğrulanmalı.

**Dosyalar:** [supabase/functions/admob-ssv/index.ts](supabase/functions/admob-ssv/index.ts), [supabase/migrations/20261217010000_admob_ssv.sql](supabase/migrations/20261217010000_admob_ssv.sql), [src/hooks/useRewardedAd.ts](src/hooks/useRewardedAd.ts), [src/services/app.ts](src/services/app.ts).

### 9.3 Keşfet: "Oy verdiğim hikayeleri gösterme" filtresi (yeni özellik)

- Filtre çekmecesinde, yalnızca giriş yapmış kullanıcıya görünen bir onay kutusu var. **Varsayılan olarak seçili**; seçiliyken kullanıcının oy verdiği hikayeler Keşfet'te listelenmez. Kutunun işareti kaldırılıp _Uygula_'ya basılınca oy verilen hikayeler de görünür. _Temizle_ varsayılana (seçili) döner.
- Filtre sunucuda uygulanıyor (`story_votes` ile anti-join; RLS gereği yalnızca kullanıcının kendi oyları dikkate alınıyor), bu yüzden sayfalama bozulmuyor. Oy verildikten sonra Keşfet listesi yenileniyor ve oylanan hikaye listeden düşüyor.
- Doğrulama: 112 hikayenin 24'üne oy vermiş bir kullanıcı için sorgu 88 hikaye döndürdü (başkalarının oyları etkilemiyor).
- Dosyalar: [DiscoverFilterDrawer.tsx](src/components/discover/DiscoverFilterDrawer.tsx), [discover.tsx](<src/app/(tabs)/discover.tsx>), [services/story.ts](src/services/story.ts), [actions/story.ts](src/actions/story.ts).

---

## 10. YAPILMASI ZORUNLU MANUEL ADIMLAR

Aşağıdakiler koddan yapılamıyor; panellerden senin yapman gerekiyor. **Yeni sürümü mağazaya göndermeden önce** 🔴 işaretlilerin hepsi tamamlanmalı.

### 10.1 Supabase Dashboard (`kim-hakli` projesi)

- [x] 🔴 **Authentication → Providers → Email** sağlayıcısını aç. E-posta ile giriş butonu bu açılmadan çalışmaz.
- [x] 🔴 **Authentication → Providers → Email → "Confirm email"** ayarına karar ver.
  - Açıksa: kullanıcıya doğrulama e-postası gider; doğrulama linki **Authentication → URL Configuration → Site URL**'e yönlenir. Site URL'yi `https://kimhakli.tr` yap ve bu sayfada "E-postan doğrulandı, uygulamaya dönüp giriş yapabilirsin" gibi bir mesaj göster.
  - Kapalıysa: kullanıcı kayıttan hemen sonra giriş yapmış olur.
- [x] 🟠 **Authentication → Email Templates** altındaki doğrulama e-postası şablonunu Türkçeleştir (şablon varsayılan olarak İngilizce).
- [ ] 🟠 **Authentication → Password Security → "Leaked password protection"** seçeneğini aç. **Ertelendi (2026-12-17):** Organizasyon Free planda, bu özellik Pro plan gerektiriyor; Pro'ya geçilince açılacak. O zamana kadar güvenlik denetimindeki `auth_leaked_password_protection` uyarısı (WARN) beklenen bir durum.
- [x] 🔴 **Admin paneli / içerik yönetim aracını kontrol et.** Güvenlik migration'ından sonra giriş yapmış kullanıcılar (admin rolü dahil) şunları artık yapamıyor:
  - `users` tablosunda `role`, `credit_count`, `status` gibi alanları güncellemek,
  - `story_votes` tablosuna yazmak.

  Bu işlemleri yapan bir admin panelin varsa, ya **service role key** ile çalışan bir sunucu ya da edge function üzerinden yapmalı. Hikaye, sahne, kategori ve app_config yönetimi değişmedi (admin politikaları duruyor).

- [x] 🟠 **Kredi düzenleme:** Kullanıcı kredisi artık yalnızca `credit_transactions` defterinden hesaplanıyor. Bir kullanıcıya kredi eklemek/düşmek için `users.credit_count`'u değiştirmek **etkisizdir**; bunun yerine `transaction_type = 'admin_adjustment'` ile pozitif ya da negatif bir `credit_transactions` kaydı ekle (service role ya da SQL Editor ile).
- [ ] 🟠 **Yeni sürüm yayınlandıktan sonra** `app_config` tablosundaki `android_version` ve `ios_version` değerlerini yeni sürüme yükselt. Böylece kapatılan eski fonksiyonları (`get_leaderboard`, `apply_referral_code`) kullanabilecek eski sürümler güncellemeye zorlanır.

### 10.2 AdMob Paneli

- [x] 🔴 **Privacy & messaging → European regulations (GDPR)** mesajı oluştur ve **iOS ve Android uygulamalarının ikisi için de yayınla**. Mesaj yayınlanmazsa onay formu çıkmaz; AB/İngiltere kullanıcılarına reklam gösterimi kısıtlanabilir ve Google politikası gereği zorunludur.
- [x] 🟠 **Privacy & messaging → IDFA explainer** (iOS) mesajı oluştur ve yayınla. Bu mesaj ATT sorusundan önce kısa bir açıklama gösterir ve izin oranını artırır. Yayınlamazsan uygulama ATT sorusunu yine de doğrudan sorar.
- [x] 🔴 **Apps → [uygulama] → app-ads.txt** durumunun "Verified" olduğunu kontrol et (iki uygulama için de).
  - ✅ 17 Aralık 2026: İki uygulama da "app-ads.txt dosyası bulundu ve doğrulandı" (App Store 6784822130, Google Play com.oakkoca.kimhakli). Sorguların %100'ü yetkilendirilmiş.
- [x] 🔴 **Mediation → Unity mediation grupları:** banner ve ödüllü reklam birimlerinin Unity'yi içeren mediation gruplarına bağlı olduğunu kontrol et.
  - **Not:** Unity Ads, AdMob mediation'da **native formatı desteklemiyor** (yalnızca banner, geçiş, ödüllü). Keşfet native birimi Unity grubuna eklenemez; o birim yalnızca AdMob ağı (ve native destekleyen başka kaynaklar) ile dolar.
  - Format ve platform başına ayrı grup gerekir → 4 grup: **Banner/Android**, **Banner/iOS**, **Ödüllü/Android**, **Ödüllü/iOS**. Her grupta: Durum _Etkin_, Konum _Tüm ülkeler_ (veya TR dahil), Reklam kaynakları içinde **Unity Ads (Bidding)** var ve eşlemesi doğru: platforma uygun **Game ID** + Unity Dashboard'daki o formatın **Placement ID**'si (Android grubuna Android Game ID, iOS grubuna iOS Game ID).
  - Gruplara bağlı olması gereken birimler ([src/constants/ads.ts](src/constants/ads.ts)):

    | Birim                   | Android                                  | iOS                                      |
    | ----------------------- | ---------------------------------------- | ---------------------------------------- |
    | Banner — home           | `ca-app-pub-7102780910526722/2449801415` | `ca-app-pub-7102780910526722/1910865506` |
    | Banner — vote_result    | `ca-app-pub-7102780910526722/9897166736` | `ca-app-pub-7102780910526722/1575703445` |
    | Banner — bookmark       | `ca-app-pub-7102780910526722/8938655312` | `ca-app-pub-7102780910526722/2041506259` |
    | Banner — vote_history   | `ca-app-pub-7102780910526722/5019023387` | `ca-app-pub-7102780910526722/6559903984` |
    | Banner — unlock_stories | `ca-app-pub-7102780910526722/3705941713` | `ca-app-pub-7102780910526722/3933740647` |
    | Ödüllü                  | `ca-app-pub-7102780910526722/5613276521` | `ca-app-pub-7102780910526722/3913182047` |
    | Native — discover       | `…/9972499991` (Unity yok)               | `…/3407091648` (Unity yok)               |

  - **Durum (17.12.2026):**
    - 4 grup da var, etkin, Tüm ülkeler hedefli ve birimler doğru bağlı: `banner` (Android, 3190058090), `banner_ios` (6538931628), `KH_Rewarded_Android` (3184214073), `KH_Rewarded_iOS` (8194260511).
    - İlk kontrolde ödüllü gruplarda Teklif verme'de AdMob Network + Unity Ads vardı; banner gruplarında **yalnızca AdMob Network** vardı (Unity yoktu, aşağıda eklendi).
    - ⚠️ Unity Dashboard'da (Monetization → Placements) **hiç placement yoktu**; ödüllü gruplardaki Unity eşlemeleri geçersiz bir yere işaret ediyordu (Code 301'in olası nedeni). Bidding placement'ları oluşturuldu:

      | AdMob grubu         | Unity Game ID | Placement ID          |
      | ------------------- | ------------- | --------------------- |
      | banner (Android)    | `800538397`   | `BP_Banner_Android`   |
      | banner_ios          | `800538399`   | `BP_Banner_iOS`       |
      | KH_Rewarded_Android | `800538397`   | `BP_Rewarded_Android` |
      | KH_Rewarded_iOS     | `800538399`   | `BP_Rewarded_iOS`     |

      (Interstitial placement'ları da oluştu, uygulamada kullanılmıyor. Game ID'leri Unity → Apps sayfasından doğrula.)

    - [x] Banner gruplarına Unity Ads (Teklif verme) ekle; 5 birimi yukarıdaki değerlerle eşle. ✅ 17.12.2026: `banner` ve `banner_ios` gruplarında 5'er birim eşlendi, Unity Ads etkin.
    - [x] Ödüllü gruplarda Unity Ads → **Düzenle**: eşlemeyi yukarıdaki değerlerle güncelle. ✅ 17.12.2026: iki grupta da "İzle Kazan" yukarıdaki Game ID / Placement ID ile eşlendi.
      - ⚠️ `KH_Rewarded_Android` eşlemesi önceden `Game ID: 2857610ad`, `Placement ID: nt1cq62z4x3kuj8n` idi. Bunlar Unity Ads değerleri değil, LevelPlay (ironSource) app key / ad unit biçiminde. Unity Ads adaptörü bununla başlatılamıyor; **Code 301 hatasının büyük ihtimalle nedeni bu**. Android uygulamasında eski `2857610ad` Game ID'si AdMob'da kayıtlı kalmış olabilir (kullanılmıyor).
    - [ ] ~1 saat sonra Ad Inspector'da Unity adaptör durumunu tekrar kontrol et.

- [ ] 🔴 **Ad Inspector** ile Unity adaptörünü test et (Mediation Test Suite kullanımdan kalktı; yerini Ad Inspector aldı). Adaptör sürümü (Android `com.google.ads.mediation:unity:4.17.0.0` + `com.unity3d.ads:unity-ads:4.17.0`, iOS `GoogleMobileAdsMediationUnity 4.17.0.0`), kullanılan Google Mobile Ads SDK (iOS 13.1.0, Android 25.0.0) ile uyumlu olmalı; uyumsuzsa [app.config.js](app.config.js) (iOS extraPods) ve [plugins/withUnityAdsMediation.js](plugins/withUnityAdsMediation.js) (Android) içindeki sürümleri güncelle.
  - **Ad Inspector'ı açma:** AdMob → Settings → Test devices'a cihaz kayıtlı olmalı (Android test cihazı eklendi, hareket: Salla). Dev build'de Ayarlar → "Ad Inspector (Geliştirici)" butonu (`__DEV__` ile sınırlı, [src/app/settings.tsx](src/app/settings.tsx) → `openAdInspector` [src/services/ads.ts](src/services/ads.ts)); production build'de telefonu sallayarak.
  - **Not:** Dev build Google'ın test reklam birimlerini (`TestIds`) kullanıyor; bunlar mediation'a gitmez. Unity'den gerçek dolum görmek için production/preview build gerekir (ya da dev'de geçici olarak gerçek birim ID'leri); ardından Ad Inspector → **Single ad source test** → Unity Ads.
  - **Durum (Android, 17.12.2026):** Adapters sekmesinde Unity Ads **Failure**: `Adapter: Failed: Didn't initialize`, `SDK: Code 301 — Unity Ads SDK initialization failed: [INTERNAL_ERROR] Unknown error occurred (com.unity3d.ads)`. Adaptör GMA 25.0.0 ile yükleniyor, yani sürüm uyumsuzluğu bulgusu yok; hata Unity SDK'nın kendi başlatmasında. Privacy sekmesi normal (GDPR applies: false).
  - **Sıradaki adımlar:**
    1. Telefonda Özel DNS / VPN / reklam engelleyici varsa kapatıp yeniden dene (`*.unityads.unity3d.com` engellenmiş olabilir).
    2. AdMob → Mediation → grup → Unity Ads: Game ID'nin **Android** Game ID'si, placement ID'lerin Unity Dashboard'dakiyle birebir aynı olduğunu kontrol et.
    3. Unity Dashboard → Monetization: projede reklamların açık olduğunu ve mediation partner olarak AdMob'un seçili olduğunu kontrol et.
    4. Ayrıntılı hata için log: `adb logcat -c` → uygulamayı yeniden aç → `adb logcat -d | findstr /i "UnityAds unity3d"`.
    5. Android düzelince aynı testi iOS'ta yap.
- [ ] 🔴 **Ödüllü reklam SSV'yi devreye al** (altyapı hazır, Bölüm 9.2). Sırayla:
  1. ~~AdMob → Apps → [Android uygulaması] → Ad units → ödüllü reklam birimi (`…/5613276521`) → **Server-side verification** → callback URL olarak şunu gir:
     `https://uqvxwlvmhnnqxpdcoswb.supabase.co/functions/v1/admob-ssv`~~
  2. ~~Aynısını iOS uygulamasının ödüllü reklam birimi (`…/3913182047`) için yap.~~
  3. ~~AdMob'daki **"Verify URL"** test butonuyla dene. Yanıt `{"status":"ignored","reason":"missing_user"}` olmalı (test isteğinde kullanıcı yok, bu normal).~~
  4. ~~Yeni sürümü (bu kodu içeren build) yayınla.~~
  5. Supabase SQL Editor'de SSV'yi aç: `update public.app_config set ad_ssv_enabled = true;`
  6. Production build'de bir reklam izle ve kredinin geldiğini kontrol et. Supabase → Table Editor → `ad_reward_events` tablosunda `credited` satırı görünmeli.
  7. Eski sürümler güncellendikten sonra (min sürüm yükseltildikten sonra) eski istemci ödül fonksiyonunu kapat: `revoke execute on function public.claim_ad_reward() from authenticated;`
  - Sorun çıkarsa geri dönüş: `update public.app_config set ad_ssv_enabled = false;` (uygulama eski akışa döner, yeni build gerekmez).
- [ ] ⚪ Gerçek cihazda test ederken cihazını **Settings → Test devices** altına ekle. Geliştirme build'leri zaten test reklam ID'leri kullanıyor; production build'i kendi cihazında denerken bu adım hesabını korur.

### 10.3 Unity Dashboard (Unity Ads / LevelPlay)

- [x] 🔴 **`app-ads.txt`'e Unity satırını ekle.** `https://kimhakli.tr/app-ads.txt` şu an yalnızca Google ve `ironsrc.com` satırlarını içeriyor; `unity3d.com` satırı yok. Satırı Unity panelinden (Monetization → app-ads.txt) al ve sitedeki dosyaya ekle.
  - ✅ 17 Aralık 2026: Unity'nin `unity.com, 152290621, DIRECT` satırı ve 163 RESELLER satırı eklendi (Unity paneli: Settings → Organization → App-ads.txt). Dosya yayında (200, `text/plain`). Mağazalardaki geliştirici sitesi `https://kimhakli.tr`. Paneldeki "badUrlForm" uyarısının Unity yeniden taradıktan sonra kalkması bekleniyor; birkaç gün içinde kalkmazsa Unity'ye destek talebi açılacak.
- [x] 🟠 **Unity'nin SKAdNetwork listesini kontrol et.** Uygulamaya Google'ın resmi listesi eklendi; bu listede Unity'nin `4dzt52r2t5.skadnetwork` kimliği var. Unity kendi dokümanında ek kimlikler istiyorsa bunları [app.config.js](app.config.js) içindeki `SK_AD_NETWORK_ITEMS` dizisine ekle (Unity'nin listesi otomatik olarak çekilemedi).
  - ✅ 17 Aralık 2026: Unity'nin listesi (`skan.mz.unity3d.com/v3/partner/skadnetworks.plist.json`, 76 kimlik) karşılaştırıldı; eksik 39 kimlik eklendi, toplam 89. Geçerli olması için yeni bir iOS build gerekiyor.

### 10.4 Apple Developer / App Store Connect

- [x] 🔴 **`ios.appleTeamId` ekle:** _(Yapıldı: `HJ9CQBWJPC`)_ `@bacons/apple-targets` (bildirim servis eklentisi) Team ID olmadan iOS build'inde hata verebilir. Team ID'yi Apple Developer → Membership sayfasından al ve [app.config.js](app.config.js) içinde `ios: { appleTeamId: 'XXXXXXXXXX' }` olarak ekle (ya da bana ver, ben ekleyeyim).
- [x] 🔴 **App Store Connect → App Privacy** bölümünü güncelle (yoksa Guideline 5.1.2 nedeniyle ret riski var):
  - **Tracking: Yes.** Artık ATT isteniyor ve IDFA reklam için kullanılıyor. "Data Used to Track You" altında _Identifiers → Device ID_ ve _Usage Data → Advertising Data_ işaretlenmeli.
  - **Contact Info → Email Address** (e-posta ile giriş ve Google/Apple girişi), **Name** (kullanıcı adı), **User Content → Photos** (profil fotoğrafı), **Identifiers → User ID**.
  - ✅ 18 Aralık 2026: Form dolduruldu (değişiklikler yayındaki uygulamada anında geçerli). Beyan edilenler:
    - _Tracking (linked değil):_ Device ID, Advertising Data, Coarse Location (reklam SDK'sı IP'den çıkarıyor).
    - _Tracking ve linked:_ Product Interaction (oylar, açılan hikayeler, reklam SDK'sı).
    - _Linked:_ Name, Email Address, Photos, User ID, Other Data (cinsiyet, referral_source).
    - _Linked değil:_ Crash Data, Performance Data.
    - Privacy Policy URL değişikliği yeni sürüm gerektiriyor; gerekirse bir sonraki iOS sürümünde güncellenecek.
- [x] 🔴 **Hesap silme (Guideline 5.1.1(v)):** uygulama hesabı _soft delete_ ile siliyor. App Review notlarında hesap silmenin nasıl yapıldığını (Profil → Ayarlar → Hesabımı Sil) yaz. Destek sayfasında (`kimhakli.tr/support`) silme talebinin verilerin silinmesiyle sonuçlandığını açıkla. Apple gerçek silme bekleyebilir; ret gelirse tam silmeye geçmemiz gerekir.
  - Karar: soft delete kalıyor. Silinmiş hesap giriş yapınca "Hesabınız Silinmiş" modalı çıkıyor ve uygulamaya alınmıyor. Sunucuda `vote_story` / `claim_ad_reward` / `save_push_token` silinmiş hesabı `ACCOUNT_DELETED` ile reddediyor (`20261218000000_block_deleted_accounts.sql`). App Review notu ve destek metni "veriler silinir" dememeli; "hesap kapatılır, profil gizlenir" demeli.
  - ✅ App Store Connect (1.8.7): Sign-in bilgisi (`applereview@kimhakli.tr`) ve hesap silme notu girildi; migration canlıya uygulandı.
  - ⏳ Build 41 (1.8.7) ile gönderilecek; yeni onay metni bu build'de. Ret gelirse kalıcı silmeye geçmek gerekir. Apple test hesabını silerse sonraki sürümden önce `users.status` → `active` yapılmalı.
- [x] 🟠 **Push Notifications / Notification Service Extension** için Apple Developer'da App ID ve provisioning profile'ların güncel olduğunu kontrol et (EAS genelde otomatik yönetir).

### 10.5 Google Play Console

- [x] 🔴 **App content → Data safety** formunu güncelle: e-posta adresi, ad, fotoğraf, kullanıcı kimliği, **Advertising ID** (reklam), uygulama etkileşimleri. Veriler aktarımda şifreleniyor; kullanıcı silme talep edebiliyor.
- [x] 🔴 **App content → Ads:** "Uygulama reklam içerir: Evet" olarak işaretli olmalı.
- [x] 🔴 **App content → Data deletion / Account deletion URL:** Play Store, uygulamayı kurmadan da hesap silme talebi yapılabilecek bir web bağlantısı ister. `kimhakli.tr` üzerinde bir hesap silme sayfası (ya da destek formu) olmalı ve bağlantısı buraya girilmeli.
  - ✅ 18 Aralık 2026: Veri güvenliği formuna `https://kimhakli.tr/privacy-policy` girildi (13. madde "Hesap Silme", talep yolu: kim.hakli.contact@gmail.com).
  - [ ] 🟠 13. madde güncellenecek: uygulama içi adımlar (Profil → Ayarlar → Hesabımı Sil), silinen/saklanan veri türleri ve saklama süresi. ⚠️ Metin şu an "kalıcı olarak silinir" diyor, ama `delete-account` yalnızca soft delete yapıyor (veriler süresiz kalıyor). Metin ile backend davranışı birbirini tutmalı.
- [x] 🟠 **Advertising ID beyanı:** `AD_ID` izni manifestte var; Play Console → App content → Advertising ID beyanı "Evet, reklam için kullanılıyor" olmalı.

### 10.6 Build, sürüm ve dağıtım

- [x] 🔴 **Yeni EAS build al (iOS ve Android).** Native değişiklikler var: `expo-tracking-transparency`, `expo-file-system`, Info.plist (ATT + SKAdNetwork), `userInterfaceStyle: 'automatic'`. OTA güncelleme yetmez.
  - Sürüm artırma kuralı: `package.json` → `version`, `app.config.js` → `ios.buildNumber` ve `android.versionCode`.
  - `eas build --platform android --profile production` / `eas build --platform ios --profile production` → `eas submit --platform ios`
  - ✅ 18 Aralık 2026: 1.8.7 (build 41) Android AAB ve iOS build alındı; iOS App Store Connect'e gönderildi. Android AAB Play Console'a elle yüklenmeli.
- [x] 🟠 **EAS ortam değişkenleri (expo.dev → Project → Environment variables):** yalnızca `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_WEB_CLIENT_ID` gerekli. Eski Firebase değişkenleri silinebilir. Yerel `.env` dosyandaki Firebase değişkenleri de artık kullanılmıyor.
  - ✅ 18 Aralık 2026: EAS production ortamından 7 Firebase değişkeni, `EXPO_PUBLIC_STORAGE_BASE_URL`, `EXPO_PUBLIC_ANDROID_CLIENT_ID` ve `EXPO_PUBLIC_IOS_CLIENT_ID` silindi. Kalanlar: 3 `EXPO_PUBLIC_*` + `GOOGLE_SERVICES_JSON` / `GOOGLE_SERVICES_PLIST` (app.config.js kullanıyor, silinmemeli). Yerel `.env` de aynı şekilde temizlendi.
- [ ] 🔴 **Bölüm 7'deki manuel test listesini** production build üzerinde uygula. Ek olarak:
  - iOS'ta ilk açılışta (AB dışında) ATT sorusunun çıktığını,
  - AB VPN'i ile onay formunun çıktığını ve Ayarlar'da "Reklam Gizlilik Tercihleri"nin göründüğünü,
  - banner, native ve ödüllü reklamların yüklendiğini kontrol et.
- [ ] 🟠 **Değişiklikleri commit et.** Bu oturumdaki değişiklikler henüz commit edilmedi. `supabase/migrations/` klasörü de commit'e dahil edilmeli (canlıya zaten uygulandı; dosya kayıt amaçlı).
