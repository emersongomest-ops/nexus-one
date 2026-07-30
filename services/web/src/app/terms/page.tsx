import { redirect } from "next/navigation";

/** Deep link → login com modal (mantém a tela de entrar visível atrás). */
export default function TermsPage() {
  redirect("/?legal=terms");
}
