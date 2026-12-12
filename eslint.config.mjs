import nextVitals from "eslint-config-next/core-web-vitals";

export default [
  ...nextVitals,
  {
    // Keep the Hooks 5 enforcement level when upgrading from Next's legacy lint preset.
    rules: {
      "react-hooks/immutability": "off",
      "react-hooks/purity": "off",
      "react-hooks/refs": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
];
