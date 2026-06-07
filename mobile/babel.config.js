module.exports = function (api) {
  api.cache(true);
  // babel-preset-expo (SDK 54) automatically includes the react-native-worklets
  // babel plugin required by react-native-reanimated 4.
  return {
    presets: ["babel-preset-expo"],
  };
};
