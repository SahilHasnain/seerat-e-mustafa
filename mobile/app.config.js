const fs = require('node:fs');
const path = require('node:path');

const { DEFAULT_PROJECT_ID, getProject, projectIds } = require('./brands');

const projectId = process.env.APP_PROJECT_ID || DEFAULT_PROJECT_ID;
const brand = getProject(projectId);
const assetRoot = `./brands/${projectId}/assets`;

// Expo inlines EXPO_PUBLIC_* values into bundles, including statically rendered routes.
process.env.EXPO_PUBLIC_PROJECT_ID = projectId;

const assertAsset = (assetPath, label) => {
  if (!assetPath || !fs.existsSync(path.join(__dirname, assetPath))) {
    throw new Error(`Project "${projectId}" is missing ${label}: ${assetPath || '<unset>'}`);
  }
  return assetPath;
};

const appIcon = assertAsset(`${assetRoot}/images/icon.png`, 'app icon');
const splashIcon = assertAsset(`${assetRoot}/images/splash-icon.png`, 'splash icon');
const adaptiveForeground = assertAsset(
  `${assetRoot}/images/android-icon-foreground.png`,
  'adaptive icon foreground',
);
const adaptiveBackground = assertAsset(
  `${assetRoot}/images/android-icon-background.png`,
  'adaptive icon background',
);
const adaptiveMonochrome = assertAsset(
  `${assetRoot}/images/android-icon-monochrome.png`,
  'adaptive icon monochrome',
);
const favicon = fs.existsSync(path.join(__dirname, `${assetRoot}/images/favicon.png`))
  ? `${assetRoot}/images/favicon.png`
  : appIcon;
const iosIcon = fs.existsSync(path.join(__dirname, `${assetRoot}/expo.icon/icon.json`))
  ? `${assetRoot}/expo.icon`
  : undefined;

if (!brand.app?.name || !brand.app?.slug || !brand.app?.scheme) {
  throw new Error(`Project "${projectId}" is missing app identity configuration`);
}
if (!brand.storageNamespace) {
  throw new Error(`Project "${projectId}" is missing a storage namespace`);
}
if (!brand.ui?.tagline || !brand.ui?.homeTitle || !brand.ui?.libraryTitle || !brand.ui?.searchTitle) {
  throw new Error(`Project "${projectId}" is missing UI copy configuration`);
}
if (!brand.palette?.light || !brand.palette?.dark || !brand.palette?.accent) {
  throw new Error(`Project "${projectId}" is missing palette configuration`);
}

const android = {
  adaptiveIcon: {
    foregroundImage: adaptiveForeground,
    backgroundImage: adaptiveBackground,
    monochromeImage: adaptiveMonochrome,
    backgroundColor: brand.splash?.backgroundColor || '#FFFFFF',
  },
  predictiveBackGestureEnabled: false,
};
if (brand.app.packageId) {
  android.package = brand.app.packageId;
}
if (Number.isInteger(brand.app.versionCode) && brand.app.versionCode > 0) {
  android.versionCode = brand.app.versionCode;
}

const ios = {};
if (iosIcon) {
  ios.icon = iosIcon;
}

const web = {
  output: 'static',
  favicon,
};
if (brand.app.shortName) {
  web.shortName = brand.app.shortName;
}

const extra = {
  router: {},
  projectId,
  projectIds,
  brand,
};
if (brand.app.easProjectId) {
  extra.eas = { projectId: brand.app.easProjectId };
}

module.exports = {
  expo: {
    name: brand.app.name,
    slug: brand.app.slug,
    version: '1.0.0',
    orientation: 'portrait',
    icon: appIcon,
    scheme: brand.app.scheme,
    userInterfaceStyle: 'automatic',
    ios,
    android,
    web,
    plugins: [
      'expo-router',
      [
        'expo-splash-screen',
        {
          backgroundColor: brand.splash?.backgroundColor || '#FFFFFF',
          image: splashIcon,
          imageWidth: brand.splash?.imageWidth || 76,
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra,
  },
};
