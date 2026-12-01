# Pedidos de candidatos pela LGPD

O candidato pode pedir para **ver**, **corrigir** ou **apagar** os próprios dados (LGPD, art. 18). A resposta completa
sai em até **15 dias** (art. 19, II). Tudo acontece em `/admin/lgpd` (menu **Pedidos LGPD**).

## Passo a passo

1. **Confira a identidade.** O pedido precisa vir do mesmo e-mail usado na inscrição. Se vier de outro endereço,
   peça que o candidato escreva do e-mail da inscrição. Na dúvida, não atenda e recuse com o motivo "identidade".
2. **Registre o pedido** com o tipo, o e-mail e a data em que ele chegou. O sistema procura as inscrições com esse
   e-mail em todas as turmas e gera um protocolo (por exemplo, `LGPD-2026-0001`). O prazo aparece na lista.
3. **Atenda**, conforme o tipo:
   - **Acesso:** clique em **Baixar dados (JSON)**. O arquivo traz a inscrição, as etapas, a nota da Mindsight, as
     avaliações (com avaliadores numerados, sem nomes da equipe) e as anotações do RH. Se o candidato pedir, baixe
     também o currículo e o vídeo. Envie tudo respondendo ao e-mail do pedido.
   - **Correção:** ajuste os campos no formulário. Valem as mesmas regras do formulário de inscrição. Arquivos,
     consentimento, etapa e avaliações não mudam por aqui.
   - **Exclusão:** um **Admin** digita EXCLUIR e confirma. Saem as inscrições, currículo, vídeo, anotações,
     avaliações e histórico, e o pedido fica concluído. Um usuário de RH vê o pedido, mas precisa chamar um Admin.
4. **Responda ao candidato** do e-mail do RH, citando o protocolo.
5. **Encerre o pedido** como Concluído (acesso e correção) ou Recusado, com o motivo. A exclusão se encerra sozinha.

## O que fica registrado

- `privacy_requests`: tipo, data do pedido, situação, quem registrou e quem encerrou, as inscrições encontradas
  (só IDs), os **nomes** dos campos corrigidos e as contagens da exclusão. O e-mail do candidato **não** é guardado:
  fica só um hash (HMAC com a chave do servidor), o suficiente para achar pedidos anteriores da mesma pessoa. O
  registro sobrevive à exclusão das inscrições, como prova de que o pedido foi atendido.
- Auditoria (`/admin/auditoria`): registro, download, correção, exclusão e encerramento, com link para o pedido.
- Ninguém altera nem apaga o registro pela API: tudo passa pelo servidor, depois de conferir o papel.

## CSV sem contatos

Na lista e no quadro há dois botões de exportação. **Exportar CSV sem contatos** tira e-mail, telefone e LinkedIn
da planilha. Use essa versão sempre que a planilha for circular fora do RH. A auditoria registra qual das duas foi
baixada (`contacts: true/false`).
