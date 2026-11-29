import Image from "next/image";
import {
  Compass,
  Factory,
  GraduationCap,
  MapPin,
  MessagesSquare,
  MonitorCheck,
  Repeat,
  Rocket,
  Send,
  Users,
} from "lucide-react";
import { MACRO_AREAS } from "@/lib/validation/application";
import { SITE_IMAGES } from "@/lib/site-assets";
import { cn } from "@/lib/utils";
import { BenefitsCarousel } from "./benefits-carousel";
import { CtaButton } from "./cta-button";
import { Section, SectionHeading } from "./section";

// Ordem e textos revisados pelo Kuramoto em 29/11/2026: 01 O Grupo Sallo, 02 O Programa (com a Jornada),
// 03 Pré-requisitos, 04 Benefícios, 05 Etapas. Layout em cards e bentos escolhido na mesma data
// (01 A, 02 A + Jornada B, 03 A, 05 A da página de propostas).
//
// Cards com texto branco sobre laranja usam `bg-brand-strong` (o laranja da marca não passa no contraste AA).

/** Card base dos bentos. */
function Tile({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("flex flex-col gap-3 rounded-3xl border p-6", className)}>{children}</div>;
}

function BigNumber({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("font-display text-3xl leading-none md:text-4xl", className)}>{children}</span>;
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
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile className="bg-brand-strong border-brand-strong text-brand-foreground justify-end">
          <BigNumber>30+</BigNumber>
          <p>anos de trajetória, crescimento e inovação</p>
        </Tile>
        <div className="relative min-h-64 overflow-hidden rounded-3xl sm:col-span-2 lg:row-span-2">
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
        <Tile className="bg-ink-card border-ink-border justify-end">
          <BigNumber>30 mil m²</BigNumber>
          <p className="text-ink-muted text-sm">de parque industrial</p>
        </Tile>
        <Tile className="bg-ink-card border-ink-border justify-end">
          <BigNumber>1.000+</BigNumber>
          <p className="text-ink-muted text-sm">colaboradores diretos e 3.000 indiretos</p>
        </Tile>
        <Tile className="bg-ink-card border-ink-border sm:col-span-2">
          <p className="text-ink-muted leading-relaxed">
            Há mais de 30 anos, o Grupo Sallo constrói uma trajetória de crescimento e inovação. Somos a maior confecção
            do Centro-Oeste, conectando moda, tecnologia e desenvolvimento humano.
          </p>
          <ul aria-label="Empresas do Grupo Sallo" className="flex flex-wrap gap-2">
            {SALLO_BRANDS.map((b) => (
              <li key={b} className="border-ink-border rounded-full border px-3 py-1.5 text-sm">
                {b}
              </li>
            ))}
          </ul>
        </Tile>
        <Tile className="bg-card text-primary border-transparent sm:col-span-2">
          <p className="font-display text-lg leading-snug">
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
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative min-h-72 overflow-hidden rounded-3xl sm:col-span-2 lg:col-span-3 lg:row-span-2">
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
        <Tile className="bg-card text-muted-foreground leading-relaxed sm:col-span-2 lg:col-span-3">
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
          <p className="text-sm">meses de programa</p>
        </Tile>
        <Tile className="bg-brand-strong border-brand-strong text-brand-foreground justify-end">
          <BigNumber>Fev</BigNumber>
          <p className="text-sm">início em 2027</p>
        </Tile>
        <Tile className="bg-accent border-accent text-primary justify-end sm:col-span-2 lg:col-span-1">
          <span className="text-brand-strong bg-background inline-flex size-11 items-center justify-center rounded-xl">
            <Users aria-hidden="true" className="size-5" />
          </span>
          <p className="text-sm font-medium">Mentoria mensal da liderança</p>
        </Tile>
      </div>
    </Section>
  );
}

/** Cada fase pinta os meses dela no calendário e a borda do card. */
const JOURNEY = [
  {
    icon: Compass,
    when: "Mês 1",
    months: [1],
    color: "bg-white text-primary",
    border: "border-t-white",
    title: "Imersão",
    text: "Quatro semanas percorrendo a cadeia inteira, do estilo à expedição, acompanhando uma peça real do croqui até a prateleira.",
  },
  {
    icon: Repeat,
    when: "Meses 2 a 7",
    months: [2, 3, 4, 5, 6, 7],
    color: "bg-brand-strong text-brand-foreground",
    border: "border-t-brand",
    title: "Job rotation",
    text: "Três rotações de dois meses em macroáreas diferentes, com tarefas reais e um mini-projeto em cada uma.",
    areas: true,
  },
  {
    icon: Rocket,
    when: "Meses 8 a 12",
    months: [8, 9, 10, 11, 12],
    color: "bg-lilac text-primary",
    border: "border-t-lilac",
    title: "Área de destino e Projeto Legado",
    text: "Você se fixa numa área e lidera um projeto com meta, patrocinador e apresentação final para a diretoria.",
  },
] as const;

/** Continuação da seção 02: a jornada do estagiário dentro do programa. */
export function JornadaSection() {
  return (
    <Section id="jornada" tone="ink">
      <SectionHeading
        id="jornada"
        number="02"
        eyebrow="A Jornada"
        title="Sua trilha de desenvolvimento começa aqui."
        lead="Um caminho pensado para você evoluir a cada etapa."
        dark
      />

      {/* O calendário é só visual: os cards abaixo dizem os mesmos meses em texto. */}
      <div aria-hidden="true" className="mt-12 grid grid-cols-6 gap-1.5 md:grid-cols-12">
        {JOURNEY.flatMap((phase) =>
          phase.months.map((m) => (
            <div key={m} className={cn("rounded-xl py-2.5 text-center text-sm font-semibold", phase.color)}>
              {m}
            </div>
          )),
        )}
      </div>

      <ol className="mt-4 grid gap-4 md:grid-cols-3">
        {JOURNEY.map((phase) => {
          const Icon = phase.icon;
          return (
            <li
              key={phase.title}
              className={cn(
                "bg-ink-card border-ink-border flex flex-col gap-3 rounded-3xl border border-t-8 p-6",
                phase.border,
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-ink-muted text-sm">{phase.when}</p>
                <Icon aria-hidden="true" className="text-ink-muted size-5" />
              </div>
              <h3 className="font-display text-lg leading-snug">{phase.title}</h3>
              <p className="text-ink-muted text-sm leading-relaxed">{phase.text}</p>
              {"areas" in phase && (
                <ul aria-label="Macroáreas do job rotation" className="mt-1 flex flex-wrap gap-2">
                  {MACRO_AREAS.map((a) => (
                    <li
                      key={a.value}
                      title={a.areas}
                      className="border-ink-border rounded-full border px-3 py-1.5 text-sm"
                    >
                      {a.label}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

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
      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        <Tile className="bg-primary border-primary text-primary-foreground lg:col-span-2 lg:row-span-2">
          <span className="bg-brand-strong inline-flex size-11 items-center justify-center rounded-xl">
            <GraduationCap aria-hidden="true" className="size-5" />
          </span>
          <h3 className="font-display text-lg">Cursos</h3>
          <p className="text-primary-foreground/80 text-sm">Graduação em uma destas áreas:</p>
          <ul className="flex flex-wrap gap-2">
            {COURSES.map((c) => (
              <li key={c} className="rounded-full border border-white/25 px-3 py-1.5 text-sm">
                {c}
              </li>
            ))}
          </ul>
        </Tile>
        <Tile className="bg-accent border-accent text-primary justify-end">
          <h3 className="text-sm font-medium">Formação</h3>
          <BigNumber className="text-2xl md:text-3xl">Dez/27 a Dez/28</BigNumber>
          <p className="text-sm">Formatura prevista a partir de dezembro de 2027 até dezembro de 2028.</p>
        </Tile>
        <Tile className="bg-card justify-end">
          <h3 className="text-muted-foreground text-sm font-medium">Disponibilidade</h3>
          <BigNumber className="text-primary">
            6h <span className="text-lg">por dia</span>
          </BigNumber>
          <p className="text-muted-foreground text-sm">
            30 horas por semana, em turno fixo de manhã ou de tarde, compatível com as suas aulas.
          </p>
        </Tile>
        <Tile className="bg-brand-strong border-brand-strong text-brand-foreground flex-row flex-wrap items-center gap-4 lg:col-span-3">
          <span className="text-brand-strong inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-white">
            <MapPin aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-56 flex-1">
            <h3 className="font-display text-base">Localidade & Modelo de Trabalho</h3>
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
      <BenefitsCarousel />
    </Section>
  );
}

const STEPS = [
  { icon: Send, title: "Inscrição", text: "Formulário neste site, com currículo e um vídeo de até 1 minuto." },
  { icon: MonitorCheck, title: "Testes Mindsight", text: "Avaliação comportamental, cognitiva e de fit cultural." },
  {
    icon: Factory,
    title: "Sallo Experience",
    text: "Uma manhã na fábrica, com tour, conversa com a liderança e um case em grupo.",
  },
  { icon: MessagesSquare, title: "Painel com Gestores", text: "Entrevista final com as lideranças do Grupo e o RH." },
] as const;

/** Etapas como cartões de embarque: "Chegou a hora de decolar!". */
export function EtapasSection() {
  return (
    <Section id="etapas">
      <SectionHeading
        id="etapas"
        number="05"
        eyebrow="Processo Seletivo"
        title="Seu caminho até o ELEVE+."
        lead="As datas de cada fase são enviadas por e-mail aos inscritos."
      />

      <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(({ icon: Icon, title, text }, i) => {
          const last = i === STEPS.length - 1;
          return (
            <li key={title} className="bg-card flex flex-col overflow-hidden rounded-3xl border">
              <div
                className={cn(
                  "flex items-center justify-between px-5 py-4 text-xs font-semibold tracking-[0.2em] uppercase",
                  last ? "bg-brand-strong text-brand-foreground" : "bg-primary text-primary-foreground",
                )}
              >
                <span>Etapa</span>
                <span className={cn("font-display text-2xl tracking-normal", !last && "text-brand")}>
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-3 p-5">
                <span className="bg-accent text-brand-strong inline-flex size-11 items-center justify-center rounded-xl">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="font-display text-primary text-base leading-snug">{title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{text}</p>
              </div>
              <div
                aria-hidden="true"
                className="text-muted-foreground flex justify-between border-t-2 border-dashed px-5 py-3 text-xs"
              >
                <span>ELEVE+</span>
                <span>{last ? "Decolagem" : `Próxima: ${String(i + 2).padStart(2, "0")}`}</span>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-12 flex justify-center">
        <CtaButton variant="navy">Inscreva-se agora</CtaButton>
      </div>
    </Section>
  );
}
