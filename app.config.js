const { version } = require('./package.json');

// Kaynak: https://developers.google.com/admob/ios/3p-skadnetworks (30 Ocak 2026).
// Google'ın kendi kimliği (cstr6suwn9) ve Unity Ads (4dzt52r2t5) dahildir.
const SK_AD_NETWORK_ITEMS = [
  'cstr6suwn9.skadnetwork',
  '4fzdc2evr5.skadnetwork',
  '2fnua5tdw4.skadnetwork',
  'ydx93a7ass.skadnetwork',
  'p78axxw29g.skadnetwork',
  'v72qych5uu.skadnetwork',
  'ludvb6z3bs.skadnetwork',
  'cp8zw746q7.skadnetwork',
  '3sh42y64q3.skadnetwork',
  'c6k4g5qg8m.skadnetwork',
  's39g8k73mm.skadnetwork',
  'wg4vff78zm.skadnetwork',
  '3qy4746246.skadnetwork',
  'f38h382jlk.skadnetwork',
  'hs6bdukanm.skadnetwork',
  'mlmmfzh3r3.skadnetwork',
  'v4nxqhlyqp.skadnetwork',
  'wzmmz9fp6w.skadnetwork',
  'su67r6k2v3.skadnetwork',
  'yclnxrl5pm.skadnetwork',
  't38b2kh725.skadnetwork',
  '7ug5zh24hu.skadnetwork',
  'gta9lk7p23.skadnetwork',
  'vutu7akeur.skadnetwork',
  'y5ghdn5j9k.skadnetwork',
  'v9wttpbfk9.skadnetwork',
  'n38lu8286q.skadnetwork',
  '47vhws6wlr.skadnetwork',
  'kbd757ywx3.skadnetwork',
  '9t245vhmpl.skadnetwork',
  'a2p9lx4jpn.skadnetwork',
  '22mmun2rn5.skadnetwork',
  '44jx6755aq.skadnetwork',
  'k674qkevps.skadnetwork',
  '4468km3ulz.skadnetwork',
  '2u9pt9hc89.skadnetwork',
  '8s468mfl3y.skadnetwork',
  'klf5c3l5u5.skadnetwork',
  'ppxm28t8ap.skadnetwork',
  'kbmxgpxpgc.skadnetwork',
  'uw77j35x4d.skadnetwork',
  '578prtvx9j.skadnetwork',
  '4dzt52r2t5.skadnetwork',
  'tl55sbb4fm.skadnetwork',
  'c3frkrj4fj.skadnetwork',
  'e5fvkxwrpn.skadnetwork',
  '8c4e2ghe7u.skadnetwork',
  '3rd42ekr43.skadnetwork',
  '97r2b46745.skadnetwork',
  '3qcr597p9d.skadnetwork',
  // Unity Ads listesinde olup Google listesinde olmayanlar.
  // Kaynak: https://skan.mz.unity3d.com/v3/partner/skadnetworks.plist.json (17 Aralık 2026).
  '238da6jt44.skadnetwork',
  '294l99pt4k.skadnetwork',
  '32z4fx6l9h.skadnetwork',
  '424m5254lk.skadnetwork',
  '488r3q3dtq.skadnetwork',
  '4pfyvq9l8r.skadnetwork',
  '4w7y6s5ca2.skadnetwork',
  '5a6flpkh64.skadnetwork',
  '5f5u5tfb26.skadnetwork',
  '5l3tpt7t6e.skadnetwork',
  '5lm9lj6jb7.skadnetwork',
  '5tjdwbrq8w.skadnetwork',
  '6yxyv74ff7.skadnetwork',
  '77y3x8wds4.skadnetwork',
  '9nlqeag3gk.skadnetwork',
  '9rd848q2bz.skadnetwork',
  'a8cz6cu7e5.skadnetwork',
  'av6w8kgt66.skadnetwork',
  'f73kdq92p3.skadnetwork',
  'f7s53z58qe.skadnetwork',
  'feyaarzu9v.skadnetwork',
  'g6gcrrvk4p.skadnetwork',
  'glqzh8vgby.skadnetwork',
  'k6y4y55b64.skadnetwork',
  'lr83yxwka7.skadnetwork',
  'm8dbw4sv7c.skadnetwork',
  'mj797d8u6f.skadnetwork',
  'mp6xlyr22a.skadnetwork',
  'mqn7fxpca7.skadnetwork',
  'n9x2a789qt.skadnetwork',
  'prcb7njmu6.skadnetwork',
  'pwa73g5rt2.skadnetwork',
  'v79kvwwj4g.skadnetwork',
  'vhf287vqwu.skadnetwork',
  'w9q455wk68.skadnetwork',
  'x44k69ngh6.skadnetwork',
  'xga6mpmplv.skadnetwork',
  'zmvfpc5aq8.skadnetwork',
  'zq492l623r.skadnetwork',
];

const TRACKING_PERMISSION_MESSAGE =
  'Bu izin, size daha alakalı reklamlar gösterilmesi ve uygulamanın ücretsiz kalabilmesi için kullanılır.';

export default ({ config }) => ({
  ...config,
  name: 'Kim Haklı?',
  slug: 'kim-hakli',
  scheme: 'kim-hakli',
  version,
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  ios: {
    supportsTablet: false,
    googleServicesFile: process.env.GOOGLE_SERVICES_PLIST ?? './GoogleService-Info.plist',
    bundleIdentifier: 'com.oakkoca.kimhakli',
    appleTeamId: 'HJ9CQBWJPC',
    usesAppleSignIn: true,
    buildNumber: '41',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
    associatedDomains: ['applinks:kimhakli.tr'],
  },
  android: {
    versionCode: 41,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#1C1F30',
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
    package: 'com.oakkoca.kimhakli',
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [
          {
            scheme: 'https',
            host: 'kimhakli.tr',
            pathPrefix: '/story',
          },
          {
            scheme: 'https',
            host: 'kimhakli.tr',
            pathPrefix: '/invite',
          },
        ],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
    permissions: ['android.permission.INTERNET', 'com.google.android.gms.permission.AD_ID'],
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-apple-authentication',
    'expo-notifications',
    '@bacons/apple-targets',
    [
      '@react-native-google-signin/google-signin',
      {
        iosUrlScheme: 'com.googleusercontent.apps.945226356568-armhhtcjn5abjs3kna2bg4285ohva0jc',
      },
    ],
    'expo-localization',
    [
      'expo-font',
      {
        android: {
          fonts: [
            {
              fontFamily: 'Inter',
              fontDefinitions: [
                { path: './assets/fonts/inter/Inter-Regular.ttf', weight: 400 },
                { path: './assets/fonts/inter/Inter-Medium.ttf', weight: 500 },
                { path: './assets/fonts/inter/Inter-SemiBold.ttf', weight: 600 },
                { path: './assets/fonts/inter/Inter-Bold.ttf', weight: 700 },
                { path: './assets/fonts/inter/Inter-ExtraBold.ttf', weight: 800 },
                { path: './assets/fonts/inter/Inter-Black.ttf', weight: 900 },
              ],
            },
            {
              fontFamily: 'PlayfairDisplay',
              fontDefinitions: [
                {
                  path: './assets/fonts/playfair-display/PlayfairDisplay-Regular.ttf',
                  weight: 400,
                },
                { path: './assets/fonts/playfair-display/PlayfairDisplay-Medium.ttf', weight: 500 },
                {
                  path: './assets/fonts/playfair-display/PlayfairDisplay-SemiBold.ttf',
                  weight: 600,
                },
                { path: './assets/fonts/playfair-display/PlayfairDisplay-Bold.ttf', weight: 700 },
                {
                  path: './assets/fonts/playfair-display/PlayfairDisplay-ExtraBold.ttf',
                  weight: 800,
                },
                { path: './assets/fonts/playfair-display/PlayfairDisplay-Black.ttf', weight: 900 },
              ],
            },
          ],
        },
        ios: {
          fonts: [
            './assets/fonts/inter/Inter-Regular.ttf',
            './assets/fonts/inter/Inter-Medium.ttf',
            './assets/fonts/inter/Inter-SemiBold.ttf',
            './assets/fonts/inter/Inter-Bold.ttf',
            './assets/fonts/inter/Inter-ExtraBold.ttf',
            './assets/fonts/inter/Inter-Black.ttf',
            './assets/fonts/playfair-display/PlayfairDisplay-Regular.ttf',
            './assets/fonts/playfair-display/PlayfairDisplay-Medium.ttf',
            './assets/fonts/playfair-display/PlayfairDisplay-SemiBold.ttf',
            './assets/fonts/playfair-display/PlayfairDisplay-Bold.ttf',
            './assets/fonts/playfair-display/PlayfairDisplay-ExtraBold.ttf',
            './assets/fonts/playfair-display/PlayfairDisplay-Black.ttf',
          ],
        },
      },
    ],
    [
      'expo-navigation-bar',
      {
        enforceContrast: true,
      },
    ],
    './plugins/withUnityAdsMediation',
    [
      'expo-build-properties',
      {
        android: {
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
        },
        ios: {
          useFrameworks: 'static',
          extraPods: [
            {
              name: 'GoogleUtilities',
              modular_headers: true,
            },
            {
              name: 'RecaptchaInterop',
              modular_headers: true,
            },
            {
              name: 'GoogleMobileAdsMediationUnity',
              version: '4.17.0.0',
            },
          ],
        },
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Profil fotoğraf seçimi için izniniz gerekmektedir.',
        colors: {
          cropToolbarColor: '#000000',
        },
        dark: {
          colors: {
            cropToolbarColor: '#000000',
          },
        },
      },
    ],
    [
      'react-native-google-mobile-ads',
      {
        androidAppId: 'ca-app-pub-7102780910526722~6398986416',
        iosAppId: 'ca-app-pub-7102780910526722~9471872311',
        skAdNetworkItems: SK_AD_NETWORK_ITEMS,
        userTrackingUsageDescription: TRACKING_PERMISSION_MESSAGE,
      },
    ],
    [
      'expo-tracking-transparency',
      {
        userTrackingPermission: TRACKING_PERMISSION_MESSAGE,
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#1C1F30',
        image: './assets/splash/android-splash.png',
        imageWidth: 200,
        resizeMode: 'contain',
        ios: {
          image: './assets/splash/ios-splash.png',
        },
        android: {
          image: './assets/splash/android-splash.png',
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    router: {},
    eas: {
      projectId: 'e6c9f5b0-ed68-493f-b7a8-19991091719e',
    },
  },
});
