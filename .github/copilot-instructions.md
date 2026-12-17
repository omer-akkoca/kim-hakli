# Copilot Instructions

## Project summary

Kim Haklı? is an Expo / React Native application using Expo Router. It targets Android and iOS, with a lighter React Native Web surface. The app is Turkish-first, uses NativeWind/Tailwind classes and Gluestack UI components, and connects authenticated data and RPC operations to Supabase.

## Common commands

Use npm because `package-lock.json` is committed.

- Install dependencies: `npm install`
- Start Expo: `npm start`
- Run Android: `npm run android`
- Run iOS: `npm run ios`
- Run web: `npm run web`
- Lint: `npm run lint`
- Fix lint issues: `npm run lint:fix`
- Check formatting: `npm run format:check`
- Apply formatting: `npm run format`
- Type-check: `npx tsc --noEmit`

There is currently no Jest/Vitest test runner or test script in `package.json`, and no test/spec files in the repository. Do not invent `npm test` or assume a single-test command.

Production builds use EAS:

- Android production AAB: `eas build --platform android --profile production`
- iOS production: `eas build --platform ios --profile production`
- Submit iOS: `eas submit --platform ios`
- Rebuild native Android project: `npx expo prebuild --clean --platform android`
- Rebuild native iOS project: `npx expo prebuild --platform ios --clean`

Native `android/` and `ios/` folders are generated/ignored by default. Make native configuration changes in `app.config.js` or `plugins/`, then regenerate when needed.

## Environment and secrets

Required public Expo variables are documented in `.env.example`. The main runtime variables are:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- Google/Firebase client variables
- `EXPO_PUBLIC_STORAGE_BASE_URL`

Google service files and `.env` are local/ignored secrets. Preserve the example file and do not add credentials or service files to source changes.

## Architecture

### Routing and providers

- Expo Router routes live in `src/app/`. Dynamic routes use Expo bracket syntax, for example `src/app/story/[id].tsx` and `src/app/invite/[ref].tsx`.
- `src/app/_layout.tsx` assembles the provider stack and is the main application bootstrap point.
- `src/navigation/index.tsx` defines the Stack navigator and explicitly registers screens.
- `src/app/(tabs)/` contains the bottom-tab routes; `(tabs)/_layout.tsx` supplies the custom animated tab bar.
- `src/app/index.tsx` performs top-level onboarding, authentication, referral, and profile-completion redirects.
- `AppInitializer` owns app-wide startup work: fonts, onboarding state, network state, forced updates, push-token registration, bookmarks, and the monthly reward modal.

### Data flow

- Use TanStack Query hooks in `src/actions/*.ts` for server reads and mutations. Query keys and cache updates are defined in these hooks.
- Use `src/services/*.ts` for direct Supabase table queries, storage operations, RPC calls, auth operations, and push notifications.
- Supabase is created once in `src/configs/supabase.ts`, with AsyncStorage-backed sessions on native platforms.
- Redux Toolkit is limited primarily to app/auth state and related slices in `src/store/slices/`. Typed hooks are `useAppDispatch` and `useAppSelector` from `src/store/hooks.ts`.
- Keep hooks for consumers in `src/hooks/`; providers and their context types belong in `src/providers/` and `src/contexts/`.
- Cross-feature exports use barrel `index.ts` files. Add public symbols to the relevant barrel instead of introducing unrelated deep imports.

### UI

- Reusable application components live in `src/components/`, grouped by feature.
- Generated/design-system Gluestack components live in `components/ui/`; change the design primitive there or through the generator conventions, not in feature-specific components.
- Asset exports are centralized in `assets/index.ts`, `assets/images/index.ts`, `assets/lottie/index.ts`, and `assets/vectors/index.ts`.
- NativeWind/Tailwind classes are used for layout and styling. Theme-specific values come from `useTheme()` and `src/constants/colors.ts`; do not assume a fixed light/dark scheme.
- Context-backed providers are exposed through hooks such as `useAuth`, `useTheme`, `useModal`, and `useToast`. Use the provider hook rather than importing context directly in components.

### Localization and validation

- i18n is initialized in `src/locales/i18n.ts`; the active/fallback language is Turkish (`tr`). Add translation resources in `src/locales/languages/` and use them for new user-facing copy.
- Zod schemas live in `src/schemas/`; React Hook Form is used with resolvers for forms.
- Shared data types live in `src/types/`, shared constants in `src/constants/`, and cross-cutting helpers in `src/utils/`.

## Repository conventions

- Imports use the `@/` alias for repository-root paths. Examples: `@/src/actions`, `@/src/store`, `@/components/ui`.
- Route components export as default from `src/app/**/*.tsx`; feature hooks are named `useGet...`, `useSave...`, `useSign...`, or `use...`.
- Supabase service functions throw errors using Turkish fallback messages when appropriate, and RPC names are often centralized in `src/constants/functionsNames.ts`.
- TanStack Query keys are commonly local constants such as `storyKeys` or feature-specific key maps. Preserve cache updates after unlock/vote/profile mutations when the UI depends on immediately consistent state.
- The root provider order in `_layout.tsx` matters: Redux, React Query, theme, Gluestack, modal/toast/reward, auth, app initialization, and notification observer.
- Authentication state comes from Supabase sessions and the Redux `auth` slice. A session alone is not enough for the profile state: `AuthProvider` loads/creates the profile and resets auth/bookmarks on account errors.
- Expo configuration includes app deep links for `https://kimhakli.tr/story/...` and `/invite/...`, Google sign-in, notifications, ads, Apple authentication, and custom fonts. Changes to these surfaces should be made in `app.config.js` or a config plugin.
- Supabase Edge Functions are in `supabase/functions/`; Deno code is separate from the React Native TypeScript code and should not be mixed into `src/`.
- Keep `expo-env.d.ts`, generated native folders, `.expo/`, build output, and lock/build artifacts out of source changes.
