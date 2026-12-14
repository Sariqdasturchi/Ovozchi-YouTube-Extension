/**
 * Server-side IT & technical phonetic glossary.
 * Stays strictly on the Next.js backend so translation rules are never exposed to the extension.
 */
export const IT_PHONETIC_GLOSSARY: Record<string, string> = {
  API: "ey-pi-ay",
  SDK: "es-di-key",
  SSR: "es-es-ar",
  CSR: "si-es-ar",
  UI: "yu-ay",
  UX: "yu-eks",
  CLI: "si-el-ay",
  SQL: "es-kyu-el",
  JSON: "jeyson",
  JWT: "jey-dablyu-ti",
  HTTP: "eych-ti-ti-pi",
  HTTPS: "eych-ti-ti-pi-es",
  URL: "yu-ar-el",
  HTML: "eych-ti-em-el",
  CSS: "si-es-es",
  React: "Reakt",
  "Next.js": "Nekst jey-es",
  TypeScript: "Taypskript",
  JavaScript: "Javaskript",
  Docker: "Doker",
  Kubernetes: "Kubernetis",
  Backend: "Bekend",
  Frontend: "Frontend",
  Deploy: "Deploy",
  Cache: "Kesh",
  Component: "Komponent",
  Hook: "Xuk",
  Middleware: "Midlver",
  Repository: "Repozitoriy",
};

export function buildGlossaryPromptBlock(): string {
  return Object.entries(IT_PHONETIC_GLOSSARY)
    .map(([term, reading]) => `- ${term} → ${reading}`)
    .join("\n");
}
