const config = {
  preset: "react-native",
  testMatch: ["**/tests/*.native.test.jsx"],
  transform: {
    "^.+\\.[jt]sx?$": ["babel-jest", { presets: ["module:@react-native/babel-preset"] }],
  },
};

module.exports = {
  projects: ["ios", "android", "web"].map((platform) => ({
    ...config,
    displayName: platform,
    globals: { TEST_PLATFORM: platform },
    haste: {
      ...require("react-native/jest-preset").haste,
      defaultPlatform: platform === "web" ? "ios" : platform,
    },
  })),
};
