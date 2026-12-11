// React Native CLI can miss Expo's package-level config when Expo is installed
// through pnpm's isolated workspace layout. Keep the SDK 52 package class explicit
// so PackageList.java never falls back to the obsolete expo.core namespace.
module.exports = {
  dependencies: {
    expo: {
      platforms: {
        android: {
          packageImportPath: 'import expo.modules.ExpoModulesPackage;',
          packageInstance: 'new ExpoModulesPackage()',
        },
      },
    },
  },
};
