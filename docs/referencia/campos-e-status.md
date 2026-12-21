# Campos do formulário, status e retenção

Decisões do RH de 26/11/2026. A fonte completa, com as justificativas, é a proposta
"ELEVE+ — Proposta de campos do formulário e status do processo" (Claude Doc do projeto). Este arquivo
resume o que o schema (`supabase/migrations/20261126200000_inscricoes.sql`) implementa.

## Campos

Todos obrigatórios, exceto LinkedIn. Base legal: procedimento preliminar a contrato (LGPD, art. 7º, V),
aprovada pelo jurídico em 26/11/2026.

| Etapa                 | Campo                     | Coluna                                | Regra                                                                  |
| --------------------- | ------------------------- | ------------------------------------- | ---------------------------------------------------------------------- |
| 1. Dados pessoais     | Nome completo             | `full_name`                           | 3 a 120 caracteres                                                     |
|                       | Data de nascimento        | `birth_date`                          | 16 anos ou mais na data do envio; entre 1930 e 2012 (desde 30/11/2026) |
|                       | E-mail                    | `email`                               | minúsculas, até 254; um por processo                                   |
|                       | Telefone/WhatsApp com DDD | `phone`                               | só dígitos, DDD + 8 ou 9 dígitos (`lib/validation/phone.ts`)           |
|                       | Cidade                    | `city`                                | 2 a 80 caracteres                                                      |
|                       | Estado (UF)               | `state`                               | uma das 27 UFs                                                         |
| 2. Formação           | Instituição de ensino     | `institution`                         | 2 a 120 caracteres                                                     |
|                       | Curso                     | `course`                              | texto livre, 2 a 120 caracteres                                        |
|                       | Semestre/período atual    | `semester`                            | 1 a 10                                                                 |
|                       | Previsão de conclusão     | `graduation_month`, `graduation_year` | qualquer mês de 2027 a 2029, não barra a inscrição (desde 16/12/2026)  |
| 3. Interesses e envio | Área de interesse         | `interest_area`                       | uma macroárea: Operações, Produto, Mercado, Gestão                     |
|                       | Disponibilidade           | `availability`                        | Manhã ou Tarde (turno fixo de 6 h)                                     |
|                       | LinkedIn (opcional)       | `linkedin_url`                        | começa com `https://linkedin.com/` ou `https://www.linkedin.com/`      |
|                       | Currículo                 | `resume_path`                         | PDF até 10 MB, bucket privado `candidate-files`                        |
|                       | Aceite da política        | `consent_version`, `consent_at`       | versão do texto e momento do aceite                                    |

**Data de nascimento** (incluída em 30/11/2026, a pedido do RH): confirma a idade mínima do estágio (Lei
11.788/2008) e indica quem é menor de 18 anos, caso em que o termo de compromisso é assinado também pelo responsável.
Substitui a caixa "Tenho 16 anos ou mais". Não serve para avaliar nem classificar candidatos. Inscrições gravadas
antes da mudança podem estar sem data (regra `NOT VALID` no banco); o painel mostra "Não informada".

Subáreas por macroárea (só texto de apoio no formulário): Operações (PPCP, Produção, Engenharia de
Processos, Qualidade, Logística); Produto (Estilo, Modelagem, Desenvolvimento, Suprimentos, Pilotagem); Mercado
(Comercial B2B, E-commerce, Marketing, Trade, Lojas); Gestão (Financeiro, Controladoria, Gestão de Pessoas,
TI & Dados).

O vídeo deixou de ser pedido em 21/12/2026. As colunas `video_path` e `video_url` continuam no banco só para as
inscrições antigas (no máximo uma das duas preenchida) e são apagadas pela retenção junto com a inscrição.

## Status

Seguem as 4 etapas da seção Etapas do site: Inscrição, Testes Mindsight, Sallo Experience e Painel com
Gestores (o Painel é a última fase). O RH muda o status; cada mudança vai para
`application_status_history` com quem mudou, e o candidato recebe e-mail a cada fase.

| Status                                      | Próximos possíveis                                           |
| ------------------------------------------- | ------------------------------------------------------------ |
| `recebida`                                  | `testes_online`, `nao_selecionada`, `desistiu`               |
| `testes_online`                             | `sallo_experience`, `nao_selecionada`, `desistiu`            |
| `sallo_experience`                          | `painel`, `nao_selecionada`, `desistiu`                      |
| `painel`                                    | `aprovada`, `lista_de_espera`, `nao_selecionada`, `desistiu` |
| `entrevista_final` (legado, ninguém entra)  | `aprovada`, `lista_de_espera`, `nao_selecionada`, `desistiu` |
| `aprovada`                                  | `contratada`, `desistiu`                                     |
| `lista_de_espera`                           | `aprovada`, `nao_selecionada`, `desistiu`                    |
| `contratada`, `nao_selecionada`, `desistiu` | finais                                                       |

## Retenção

Todas as inscrições de um processo são apagadas **30 dias após `selection_processes.ends_at`** (anúncio dos
aprovados), com os arquivos. Os contratados seguem para a admissão fora deste sistema. Enquanto `ends_at`
estiver vazio, nada é apagado: o admin precisa preencher a data ao encerrar o processo. Os hashes de IP do
limite de envios também duram 30 dias.

## Acesso

- **Candidato (anon):** nenhum acesso ao banco. O envio passa pelo servidor, que valida e grava.
- **RH:** lê inscrições, histórico, arquivos, critérios e avaliações; muda só `status` e `test_score`; escreve
  anotações (`application_notes`) e avaliações (`application_evaluations`) e altera ou apaga só as próprias.
- **Admin:** tudo do RH, mais apagar qualquer anotação ou avaliação, excluir inscrições, ver a equipe e a auditoria,
  editar processos e criar ou editar critérios (`evaluation_criteria`; não há exclusão, só desativar).
- **Equipe:** só por convite feito no servidor. Cadastro público desligado (`enable_signup: false`).

## Quadro do RH e funil

`/admin` mostra uma turma por vez em kanban (uma coluna por status) com o funil horizontal no topo. A lista com
paginação continua em `/admin/lista`. A conversão entre etapas usa `public.furthest_stage(applications)`, a
etapa mais avançada a que a inscrição chegou segundo o histórico: quem foi reprovado no Painel conta como quem
passou pelos testes. Lista de espera conta como Painel; Não selecionada e Desistiu ficam fora do funil.

As anotações do RH são apagadas junto com a inscrição (retenção de 30 dias). Como o candidato pode pedir acesso
aos próprios dados (LGPD, art. 18), elas tratam só do desempenho no processo.

## Avaliações e notas da Mindsight

Cada pessoa do RH avalia o candidato uma vez por etapa (`sallo_experience`, `painel`), dando
de 1 a 5 em cada critério ativo da etapa, com comentário opcional. As notas ficam em `scores` (jsonb, chave =
id do critério); um gatilho no banco recusa critério de outra etapa ou nota fora de 1 a 5.
`public.evaluation_average(applications)` dá a média geral, mostrada no card do quadro. Os critérios iniciais
são sugestões e o admin edita em `/admin/criterios`.

A nota dos testes online (`test_score`, 0 a 100) vem da planilha exportada da Mindsight, em `/admin/importar`.
O arquivo é lido no navegador e só os pares e-mail + nota vão ao servidor, que grava por
`public.import_test_scores` (security invoker, respeita a RLS) apenas em inscrições da turma escolhida. Aceita
escalas 0 a 100, 0 a 10 e 0 a 1. A planilha não é guardada.

Avaliações são apagadas junto com a inscrição, como as anotações.

## Pedidos LGPD

Pedidos de acesso, correção e exclusão ficam em `public.privacy_requests` (migration
`20261201120000_pedidos_lgpd.sql`), sem dado pessoal: o e-mail do titular entra só como hash. A equipe lê pela RLS;
registrar, corrigir, excluir e encerrar passam pelo servidor (chave secreta, depois de checar o papel). A correção
usa os mesmos schemas Zod do formulário. Só o Admin conclui exclusões. Guia do RH: `docs/operacao/pedidos-lgpd.md`.
