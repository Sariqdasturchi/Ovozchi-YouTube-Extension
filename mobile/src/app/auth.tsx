import { Redirect } from "expo-router";

/** Google'dan qaytiş manzili. Işni lib/auth.ts bajaradi, bu yerda faqat yopiladi. */
export default function AuthReturn() {
  return <Redirect href="/" />;
}
