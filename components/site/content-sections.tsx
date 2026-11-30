import Image from "next/image";
import { GraduationCap, MapPin, Users } from "lucide-react";
import { SITE_IMAGES } from "@/lib/site-assets";
import { cn } from "@/lib/utils";
import { BenefitsGallery } from "./benefits-gallery";
import { BrandsStrip, CoursesList } from "./mobile-bits";
import { Section, SectionHeading } from "./section";

// Ordem e textos revisados pelo Kuramoto em 29/11/2026: 01 O Grupo Sallo, 02 O Programa (com a Jornada),
// 03 Pré-requisitos, 04 Benefícios, 05 Etapas. Layout em cards e bentos escolhido na mesma data
// (01 A, 02 A + Jornada B, 03 A, 05 A da página de propostas).
//
// Cards com texto branco sobre laranja usam `bg-brand-strong` (o laranja da marca não passa no contraste AA).

/** Card base dos bentos. */
function Tile({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("flex flex-col gap-2 rounded-3xl border p-4 sm:gap-3 sm:p-6", className)}>{children}</div>;
}

function BigNumber({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("font-display text-2xl leading-none sm:text-3xl md:text-4xl", className)}>{children}</span>
  );
}

const SALLO_BRANDS = ["Grupo Sallo", "Sallo Jeans", "Sallo Junior", "Balada Jeans", "Sallo Têxtil"] as const;

export function SalloSection() {
  return (
    <Section id="sallo" tone="ink-gradient">
      <SectionHeading
        id="sallo"
        number="01"
        eyebrow="O Grupo Sallo"
        title="Uma história de evolução. Um futuro de oportunidades."
        dark
      />
      <div className="mt-10 grid grid-flow-dense grid-cols-2 gap-3 sm:mt-12 sm:gap-4 lg:grid-cols-4">
        <Tile className="bg-brand-strong border-brand-strong text-brand-foreground col-span-2 justify-end sm:col-span-1">
          <BigNumber className="text-4xl sm:text-3xl">30+</BigNumber>
          <p>anos de trajetória, crescimento e inovação</p>
        </Tile>
        <div className="relative col-span-2 aspect-[16/10] overflow-hidden rounded-3xl max-sm:order-1 sm:aspect-auto sm:min-h-64 lg:row-span-2">
          <Image
            src={SITE_IMAGES.factory}
            alt="Vista aérea da fábrica do Grupo Sallo, em Aparecida de Goiânia"
            placeholder="blur"
            quality={90}
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
        <Tile className="bg-ink-card border-ink-border justify-end">
          <BigNumber>5 mil</BigNumber>
          <p className="text-ink-muted text-sm">pontos de venda em todo o Brasil</p>
        </Tile>
        <Tile className="bg-ink-card border-ink-border col-span-2 justify-end max-sm:order-2 max-sm:flex-row max-sm:items-center max-sm:gap-4 sm:col-span-1">
          <BigNumber className="whitespace-nowrap">30 mil m²</BigNumber>
          <p className="text-ink-muted text-sm">de parque industrial</p>
        </Tile>
        <Tile className="bg-ink-card border-ink-border justify-end">
          <BigNumber>1.000+</BigNumber>
          <p className="text-ink-muted text-sm">colaboradores diretos e 3.000 indiretos</p>
        </Tile>
        <Tile className="bg-ink-card border-ink-border col-span-2 max-sm:order-3">
          <p className="text-ink-muted leading-relaxed max-sm:text-sm">
            Há mais de 30 anos, o Grupo Sallo constrói uma trajetória de crescimento e inovação. Somos a maior confecção
            do Centro-Oeste, conectando moda, tecnologia e desenvolvimento humano.
          </p>
          <BrandsStrip brands={SALLO_BRANDS} />
        </Tile>
        <Tile className="bg-card text-primary col-span-2 border-transparent max-sm:order-4">
          <p className="font-display text-base leading-snug sm:text-lg">
            Construímos uma grande história. Agora, queremos construir o futuro com você.
          </p>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Investimos continuamente em inovação, tecnologia e pessoas. Agora, queremos conectar a força da nossa
            história à criatividade e ao potencial de uma nova geração de talentos.
          </p>
        </Tile>
      </div>
    </Section>
  );
}

export function ProgramaSection() {
  return (
    <Section id="programa">
      <SectionHeading id="programa" number="02" eyebrow="O Programa" title="Seu futuro começa aqui." />
      <div className="mt-10 grid grid-cols-3 gap-3 sm:mt-12 sm:grid-cols-2 sm:gap-4 lg:grid-cols-6">
        <div className="relative col-span-3 aspect-video overflow-hidden rounded-3xl sm:col-span-2 sm:aspect-auto sm:min-h-72 lg:col-span-3 lg:row-span-2">
          <Image
            src={SITE_IMAGES.office}
            alt="Equipe trabalhando no escritório do Grupo Sallo"
            placeholder="blur"
            quality={90}
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
        <Tile className="bg-card text-muted-foreground col-span-3 leading-relaxed max-sm:order-1 max-sm:text-sm sm:col-span-2 lg:col-span-3">
          <p>
            O ELEVE+ é o Programa de Estágio do Grupo Sallo, criado para conectar novos talentos a experiências reais de
            aprendizado, inovação e desenvolvimento profissional.
          </p>
          <p>
            Acreditamos na força de novas ideias e no potencial de quem deseja crescer, aprender e transformar o futuro.
            Aqui, você vai conhecer de perto o funcionamento de uma grande indústria.
          </p>
        </Tile>
        <Tile className="bg-primary border-primary text-primary-foreground justify-end">
          <BigNumber>12</BigNumber>
          <p className="text-xs sm:text-sm">meses de programa</p>
        </Tile>
        <Tile className="bg-brand-strong border-brand-strong text-brand-foreground justify-end">
          <BigNumber>Fev</BigNumber>
          <p className="text-xs sm:text-sm">início em 2027</p>
        </Tile>
        <Tile className="bg-accent border-accent text-primary justify-end sm:col-span-2 lg:col-span-1">
          <span className="text-brand-strong bg-background inline-flex size-8 items-center justify-center rounded-lg sm:size-11 sm:rounded-xl">
            <Users aria-hidden="true" className="size-4 sm:size-5" />
          </span>
          <p className="text-xs font-medium sm:text-sm">Mentoria mensal da liderança</p>
        </Tile>
      </div>
    </Section>
  );
}

export { JornadaSection } from "./jornada-interativa";

const COURSES = [
  "Administração",
  "Engenharia de Produção",
  "Engenharias em geral",
  "Economia",
  "Ciências Contábeis",
  "Design de Moda",
  "Publicidade",
  "Marketing",
  "Psicologia",
  "Sistemas de Informação",
  "Ciência da Computação",
  "Estatística",
  "Áreas afins",
] as const;

export function RequisitosSection() {
  return (
    <Section id="requisitos">
      <SectionHeading
        id="requisitos"
        number="03"
        eyebrow="Pré-requisitos"
        title="O que você precisa para decolar?"
        lead="Confira os critérios para participar do ELEVE+."
      />
      <div className="mt-10 grid grid-cols-2 gap-3 sm:mt-12 sm:gap-4 lg:grid-cols-3">
        <Tile className="bg-primary border-primary text-primary-foreground col-span-2 lg:row-span-2">
          <span className="bg-brand-strong inline-flex size-11 items-center justify-center rounded-xl">
            <GraduationCap aria-hidden="true" className="size-5" />
          </span>
          <h3 className="font-display text-lg">Cursos</h3>
          <p className="text-primary-foreground/80 text-sm">Graduação em uma destas áreas:</p>
          <CoursesList courses={COURSES} />
        </Tile>
        <Tile className="bg-accent border-accent text-primary justify-end">
          <h3 className="text-sm font-medium">Formação</h3>
          <BigNumber className="text-lg sm:text-2xl md:text-3xl">Dez/27 a Dez/28</BigNumber>
          <p className="text-sm max-sm:sr-only">
            Formatura prevista a partir de dezembro de 2027 até dezembro de 2028.
          </p>
        </Tile>
        <Tile className="bg-card justify-end">
          <h3 className="text-muted-foreground text-sm font-medium">Disponibilidade</h3>
          <BigNumber className="text-primary">
            6h <span className="text-sm sm:text-lg">por dia</span>
          </BigNumber>
          <p className="text-muted-foreground text-sm max-sm:hidden">
            30 horas por semana, em turno fixo de manhã ou de tarde, compatível com as suas aulas.
          </p>
          <p className="text-muted-foreground text-xs sm:hidden">30h por semana, manhã ou tarde.</p>
        </Tile>
        <Tile className="bg-brand-strong border-brand-strong text-brand-foreground col-span-2 flex-row items-center gap-4 sm:flex-wrap lg:col-span-3">
          <span className="text-brand-strong inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-white">
            <MapPin aria-hidden="true" className="size-5" />
          </span>
          <div className="flex-1 sm:min-w-56">
            <h3 className="font-display text-sm sm:text-base">Localidade & Modelo de Trabalho</h3>
            <p className="mt-1 text-sm">
              Estágio presencial na sede do Grupo Sallo, no Polo Empresarial Goiás, em Aparecida de Goiânia.
            </p>
          </div>
        </Tile>
      </div>
    </Section>
  );
}

export function BeneficiosSection() {
  return (
    <Section id="beneficios" tone="muted">
      <SectionHeading
        id="beneficios"
        number="04"
        eyebrow="Benefícios"
        title="Benefícios para acompanhar sua jornada."
        lead="Confira os benefícios oferecidos pelo Programa ELEVE+."
      />
      <BenefitsGallery />
    </Section>
  );
}

export { EtapasSection } from "./etapas-rota";
