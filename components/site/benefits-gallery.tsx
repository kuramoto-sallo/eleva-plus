"use client";

import {
  BusFront,
  Cake,
  Handshake,
  HeartPulse,
  Languages,
  Repeat,
  ShoppingBag,
  Smile,
  Utensils,
  Wallet,
} from "lucide-react";
import { PerspectiveGallery, type GalleryItem } from "@/components/ui/perspective-gallery";

// Os ícones são componentes: a lista fica num arquivo de cliente para não cruzar a fronteira servidor/cliente.
const BENEFITS: readonly GalleryItem[] = [
  { icon: Wallet, title: "Bolsa compatível com o mercado" },
  { icon: HeartPulse, title: "Plano de saúde" },
  { icon: Smile, title: "Plano odontológico" },
  { icon: Utensils, title: "Refeição na empresa" },
  { icon: BusFront, title: "Vale-transporte ou vale-combustível" },
  { icon: Cake, title: "Day off de aniversário" },
  { icon: ShoppingBag, title: "Desconto em produtos da marca" },
  { icon: Handshake, title: "Mentoria mensal com os diretores" },
  { icon: Repeat, title: "Job rotation" },
  { icon: Languages, title: "Curso de inglês" },
];

export function BenefitsGallery() {
  return <PerspectiveGallery items={BENEFITS} label="Benefícios do ELEVE+" className="mt-14" />;
}
