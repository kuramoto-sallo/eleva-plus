"use client";

import { Analytics } from "@vercel/analytics/next";
import { prepararEvento } from "@/lib/analytics/before-send";

// Vercel Web Analytics: conta visitantes e visualizações sem cookies.
// Fica em um componente de cliente porque o filtro (beforeSend) é uma função.
export function WebAnalytics() {
  return <Analytics beforeSend={prepararEvento} />;
}
