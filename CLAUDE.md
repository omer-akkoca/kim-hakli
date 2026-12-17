# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

"Kim Haklı?" — an Expo (SDK 54, React Native 0.81, new architecture) mobile app where users read stories and vote on which side is right. Backend is Supabase (Postgres + RPC functions + Storage + Edge Functions). UI text and many error messages are in Turkish; i18n is forced to `tr` in [src/locales/i18n.ts](src/locales/i18n.ts) (`en` exists but is unused).

## Commands

```bash
npm start                 # expo start (dev client)
npm run android           # expo run:android (native build)
npm run ios               # expo run:ios
npm run lint              # expo lint (eslint 9 flat config + prettier)
npm run lint:fix
npm run format            # prettier --write
npx tsc --noEmit          # type check (no script for it)

# Regenerate native projects
npx expo prebuild --clean --platform android
npx expo prebuild --platform ios --clean

# Release builds (EAS)
eas build --platform android --profile production   # AAB
eas build --platform ios --profile production
eas submit --platform ios
```

There is no test suite.

**Version bumps** ("version: N" commits) touch three places together: `version` in [package.json](package.json), and `ios.buildNumber` + `android.versionCode` in [app.config.js](app.config.js) (`appVersionSource: local` in eas.json).

## Architecture

**Path alias:** `@/` maps to the repo root (babel module-resolver + tsconfig), so imports look like `@/src/services`, `@/components/ui/...`. Each `src/*` folder has an `index.ts` barrel; import from the barrel (`@/src/hooks`, `@/src/actions`, etc.) and add new exports to it.

**Routing:** expo-router with file routes in [src/app/](src/app/) (typed routes enabled). Every stack screen must also be registered in [src/navigation/index.tsx](src/navigation/index.tsx). Deep links: `https://kimhakli.tr/story/*` and `/invite/*` (see app.config.js), scheme `kim-hakli`.

**Root providers** are composed in order in [src/app/_layout.tsx](src/app/_layout.tsx): Redux → React Query → Theme → Gluestack → Modal → Toast → Reward → Auth → AppInitializer → NotificationObserver. Order matters (e.g. AuthProvider uses modal/toast hooks).

**Data layer — three tiers:**
1. [src/services/](src/services/) — plain async functions calling `supabase` (from [src/configs/supabase.ts](src/configs/supabase.ts)). Table queries via `supabase.from(...)`, Postgres RPCs via `supabase.rpc(NAME)` where RPC/edge function names are constants in [src/constants/functionsNames.ts](src/constants/functionsNames.ts). Services throw `Error` on Supabase errors.
2. [src/actions/](src/actions/) — React Query hooks (`useQuery`/`useInfiniteQuery`/`useMutation`) wrapping services, with per-domain query-key factories (e.g. `storyKeys`). Invalidate via these keys.
3. [src/store/](src/store/) — Redux Toolkit for client/session state only (`auth`, `bookmark`, `app` slices); use typed `useAppDispatch`/`useAppSelector` from `src/store/hooks.ts`.

**Auth:** Supabase Auth (Google Sign-In, Apple, and email). [src/providers/AuthProvider.tsx](src/providers/AuthProvider.tsx) listens to auth state, stores the session in Redux, fetches or creates the `profiles` row, and handles deleted accounts. Profile completion / referral flow goes through `complete_profile` and `referral_source` screens.

**Storage images:** story assets live in the private `story-assets` bucket; services store `image_path` and resolve signed URLs via `attachSignedImageUrls` in [src/services/storage.ts](src/services/storage.ts).

**Monetization:** Google Mobile Ads (banner + rewarded) with Unity mediation via the custom config plugin [plugins/withUnityAdsMediation.js](plugins/withUnityAdsMediation.js). Rewarded ads grant credits (`claim_ad_reward` RPC) used to unlock stories; see `RewardProvider` / `useRewardedAd`.

**Notifications:** expo-notifications, plus an iOS Notification Service Extension in [targets/notification-service/](targets/notification-service/) (via `@bacons/apple-targets`) and the `notification-cover` edge function.

**Supabase edge functions** in [supabase/functions/](supabase/functions/) are Deno (VS Code Deno is enabled only for that path; excluded from `tsconfig` and ESLint) — don't apply RN/Node conventions there.

**Database security model:** clients may write to `users` only via column-level grants (`referral_source`, `updated_at`, `platform` on update); everything credit/vote/unlock related goes through SECURITY DEFINER RPCs that use `auth.uid()` (never trust a `p_user_id` argument). `story_votes` and `user_unlocked_stories` are not directly writable by users. When adding an RPC, revoke `EXECUTE` from `public, anon` and grant explicitly. SQL changes are recorded in [supabase/migrations/](supabase/migrations/). RPC error codes (e.g. `ALREADY_VOTED`) map to Turkish messages in [src/utils/errors.ts](src/utils/errors.ts).

**Credit ledger:** the balance is `sum(credit_transactions.earned_credit)`. Spending (`unlock_story`) writes a negative `story_unlock` row; leaderboards exclude `story_unlock`. `users.credit_count` is deprecated and unused. Rewarded-ad credits go through AdMob SSV (`admob-ssv` edge function → `grant_ssv_ad_reward`) when `app_config.ad_ssv_enabled` is true; otherwise the legacy `claim_ad_reward` RPC is used.

**UI/styling:** NativeWind (Tailwind) + Gluestack UI v3. Generated gluestack primitives live in root [components/ui/](components/ui/); app-level wrappers (`AppText`, `AppButtons`, `AppInput`, `AppBar`, …) live in [src/components/ui/](src/components/ui/) — prefer the `App*` wrappers. Feature components are grouped by screen under `src/components/<feature>/`. Fonts: Inter and PlayfairDisplay (see `src/constants/fonts.ts`). Forms use react-hook-form + zod schemas from [src/schemas/](src/schemas/).

## Conventions

- Prettier: single quotes, semicolons, trailing commas, 100-col width, tailwind class sorting plugin.
- Env vars are `EXPO_PUBLIC_*` (see `.env.example`: Supabase URL/publishable key, Google web client ID). Firebase JS is not used; only the native `google-services.json` / `GoogleService-Info.plist` files remain.
- `react-hooks/exhaustive-deps` is a warning; intentional omissions carry an `eslint-disable-next-line` with a reason.
