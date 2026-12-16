import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applicationSchema,
  checkResume,
  checkVideo,
  educationSchema,
  interestsSchema,
  personalSchema,
  RESUME_MAX_BYTES,
  VIDEO_MAX_BYTES,
} from "./application";

// Dados fictícios (CLAUDE.md, LGPD).
const valid = {
  fullName: "Maria Teste da Silva",
  birthDate: "2004-05-10",
  email: "Maria.Teste@Example.com",
  phone: "(62) 9 9999-0000",
  city: "Goiânia",
  state: "GO",
  institution: "Universidade Exemplo",
  course: "Engenharia de Produção",
  semester: "5",
  graduationMonth: "12",
  graduationYear: "2027",
  interestArea: "operacoes",
  availability: "manha",
  linkedinUrl: "",
  consent: true,
  videoMode: "link",
  videoUrl: "https://youtu.be/abc123",
} as const;

describe("applicationSchema", () => {
  it("aceita uma inscrição válida e normaliza e-mail, telefone e números", () => {
    const r = applicationSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.email).toBe("maria.teste@example.com");
    expect(r.data.phone).toBe("62999990000");
    expect(r.data.semester).toBe(5);
    expect(r.data.graduationYear).toBe(2027);
    expect(r.data.linkedinUrl).toBeUndefined();
  });

  it("exige nome e sobrenome", () => {
    const r = personalSchema.safeParse({ ...valid, fullName: "Maria" });
    expect(r.success).toBe(false);
  });

  it("recusa UF fora da lista", () => {
    expect(personalSchema.safeParse({ ...valid, state: "XX" }).success).toBe(false);
  });

  it("aceita formatura em qualquer mês de 2027", () => {
    expect(educationSchema.safeParse({ ...valid, graduationMonth: "1", graduationYear: "2027" }).success).toBe(true);
  });

  it("recusa formatura depois de 2029", () => {
    const r = educationSchema.safeParse({ ...valid, graduationMonth: "1", graduationYear: "2030" });
    expect(r.success).toBe(false);
    if (r.success) return;
    expect(r.error.issues[0].path).toEqual(["graduationYear"]);
  });

  it("aceita formatura em 2028 em qualquer mês", () => {
    expect(educationSchema.safeParse({ ...valid, graduationMonth: "1", graduationYear: "2028" }).success).toBe(true);
  });

  it("recusa semestre vazio", () => {
    expect(educationSchema.safeParse({ ...valid, semester: "" }).success).toBe(false);
  });

  it("aceita só as 4 macroáreas e os 2 turnos", () => {
    expect(interestsSchema.safeParse({ ...valid, interestArea: "rh" }).success).toBe(false);
    expect(interestsSchema.safeParse({ ...valid, availability: "integral" }).success).toBe(false);
  });

  it("valida o LinkedIn só quando preenchido", () => {
    expect(interestsSchema.safeParse({ ...valid, linkedinUrl: "https://www.linkedin.com/in/teste" }).success).toBe(
      true,
    );
    expect(interestsSchema.safeParse({ ...valid, linkedinUrl: "https://exemplo.com/teste" }).success).toBe(false);
  });

  it("exige link do YouTube quando o vídeo é por link", () => {
    expect(applicationSchema.safeParse({ ...valid, videoUrl: "https://vimeo.com/1" }).success).toBe(false);
    expect(applicationSchema.safeParse({ ...valid, videoMode: "upload", videoUrl: undefined }).success).toBe(true);
  });

  it("exige consentimento", () => {
    expect(applicationSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
  });

  describe("data de nascimento", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-11-30T15:00:00Z"));
    });
    afterEach(() => vi.useRealTimers());

    it("aceita quem faz 16 anos hoje", () => {
      expect(applicationSchema.safeParse({ ...valid, birthDate: "2010-11-30" }).success).toBe(true);
    });
    it("recusa quem ainda tem 15 anos", () => {
      expect(applicationSchema.safeParse({ ...valid, birthDate: "2010-12-01" }).success).toBe(false);
    });
    it("recusa data vazia, inválida ou fora da faixa", () => {
      for (const birthDate of ["", "2004-02-30", "30/05/2004", "1920-01-01"]) {
        expect(applicationSchema.safeParse({ ...valid, birthDate }).success).toBe(false);
      }
    });
  });

  it("aceita formatura de jan/2027 a dez/2029 e recusa fora disso", () => {
    const grad = (graduationMonth: string, graduationYear: string) =>
      applicationSchema.safeParse({ ...valid, graduationMonth, graduationYear }).success;
    expect(grad("12", "2027")).toBe(true);
    expect(grad("1", "2028")).toBe(true);
    expect(grad("12", "2028")).toBe(true);
    expect(grad("1", "2027")).toBe(true);
    expect(grad("11", "2027")).toBe(true);
    expect(grad("1", "2029")).toBe(true);
    expect(grad("12", "2029")).toBe(true);
    expect(grad("12", "2026")).toBe(false);
    expect(grad("1", "2030")).toBe(false);
  });
});

describe("checkResume", () => {
  it("aceita PDF até 10 MB", () => {
    expect(checkResume({ name: "cv.pdf", type: "application/pdf", size: 1000 }).ok).toBe(true);
  });
  it("recusa outros tipos, arquivo grande e vazio", () => {
    expect(checkResume({ name: "cv.docx", type: "application/msword", size: 1000 }).ok).toBe(false);
    expect(checkResume({ name: "cv.pdf", type: "application/pdf", size: RESUME_MAX_BYTES + 1 }).ok).toBe(false);
    expect(checkResume({ name: "cv.pdf", type: "application/pdf", size: 0 }).ok).toBe(false);
    expect(checkResume(null).ok).toBe(false);
  });
});

describe("checkVideo", () => {
  it("aceita MP4, MOV e WebM até 50 MB e 1 minuto", () => {
    expect(checkVideo({ name: "v.mp4", type: "video/mp4", size: 1000 }, 59).ok).toBe(true);
    expect(checkVideo({ name: "v.mov", type: "video/quicktime", size: 1000 }, 60.5).ok).toBe(true);
    expect(checkVideo({ name: "v.webm", type: "video/webm", size: 1000 }).ok).toBe(true);
  });
  it("recusa vídeo longo, grande ou de outro tipo", () => {
    expect(checkVideo({ name: "v.mp4", type: "video/mp4", size: 1000 }, 75).ok).toBe(false);
    expect(checkVideo({ name: "v.mp4", type: "video/mp4", size: VIDEO_MAX_BYTES + 1 }).ok).toBe(false);
    expect(checkVideo({ name: "v.avi", type: "video/x-msvideo", size: 1000 }).ok).toBe(false);
  });
});
