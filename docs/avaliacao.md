# Protocolo de avaliação funcional

## 1 Finalidade e limites

A avaliação verifica a adequação funcional e o comportamento de integração do aplicativo, da API, da persistência e do simulador. Não envolve participantes e não avalia desempenho agronômico, economia de água, precisão de sensores físicos, aceitação social ou uso em campo.

Cada execução deve registrar versão/commit, ambiente, data/hora, executor, dados iniciais e evidências. Um cenário é aprovado somente quando todos os resultados esperados essenciais forem observados. Resultado parcial é registrado como falha, acompanhado de causa e impacto.

## 2 Ambientes

| Ambiente | Componentes | Limites de tempo |
|---|---|---|
| Local | App apontando para API local, Firebase Emulator Suite e simulador local | confirmação `<= 5 s`; telemetria visível `<= 5 s`; offline `<= 20 s` |
| Publicado | App cloud, API publicada, Firebase do projeto e simulador externo | confirmação `<= 10 s`; telemetria visível `<= 15 s`; offline `<= 20 s` |

Antes de cada rodada, sincronizar relógios, limpar ou identificar a massa de teste e anotar as versões. Não misturar medições locais e publicadas na mesma média.

## 3 Cenários

### C1 — Autenticar, cadastrar setor e associar dispositivo

- **Pré-condições:** usuário de teste sem sessão; dispositivo de teste provisionado; nenhum setor com o mesmo nome.
- **Passos:** cadastrar ou entrar; criar setor; informar limiares válidos; associar dispositivo; sair e entrar novamente.
- **Resultado esperado:** sessão válida; setor e associação persistidos; painel contém somente dados do usuário; configuração reaparece após novo login.
- **Evidências:** captura do setor, registro persistido e resposta de associação sem segredos.
- **Requisitos:** RF01–RF04, RNF01, RNF03.

### C2 — Receber telemetria e registrar histórico

- **Pré-condições:** C1 aprovado; simulador online com chave válida.
- **Passos:** publicar três leituras identificáveis; observar painel; abrir histórico; comparar valores e horários.
- **Resultado esperado:** API aceita as três leituras; estado atual corresponde à mais recente; histórico contém as três na ordem definida; nenhuma leitura de outro usuário aparece.
- **Medição:** para cada leitura, registrar `t_api` e `t_ui`; calcular `t_ui - t_api`.
- **Evidências:** respostas da API, documentos de leitura e captura do painel/histórico.
- **Requisitos:** RF05–RF07, RNF04, RNF08, RNF09.

### C3 — Abrir e fechar manualmente com confirmação

- **Pré-condições:** dispositivo online, válvula confirmada fechada e sem comando pendente.
- **Passos:** solicitar abertura; observar estado solicitado; simulador consulta e confirma; repetir para fechamento.
- **Resultado esperado:** cada ação cria um comando; antes da confirmação, o estado físico exibido não é antecipado; após `ack`, comando fica `ACKNOWLEDGED` e válvula confirmada muda.
- **Medição:** registrar `t_comando` e `t_ack`; calcular latência para abrir e fechar.
- **Evidências:** documentos dos comandos, confirmações, eventos e capturas anterior/posterior ao `ack`.
- **Requisitos:** RF08–RF10, RNF05, RNF07, RNF09.

### C4 — Automatizar por umidade

- **Pré-condições:** modo automático ativo; início 35%, parada 45%, máximo 120 s; válvula fechada; simulador determinístico.
- **Passos:** publicar leitura acima de 35%; publicar leitura igual ou inferior a 35%; repetir leitura seca antes do `ack`; confirmar abertura; elevar umidade até 45%; confirmar fechamento. Em execução separada, manter umidade abaixo de 45% até a duração máxima.
- **Resultado esperado:** nenhuma abertura acima do limiar; exatamente uma abertura pendente no solo seco; nenhuma duplicação; fechamento ao atingir 45%; no ensaio separado, fechamento por duração máxima; eventos coerentes.
- **Medições:** quantidade de comandos por transição, estados percorridos e tempo entre condição e comando.
- **Evidências:** série de telemetria, comandos, confirmações, eventos e configuração usada.
- **Requisitos:** RF11–RF14, RNF05–RNF07, RNF11, RB01–RB04.

### C5 — Dispositivo offline e comando sem resposta

- **Pré-condições:** dispositivo inicialmente online; perfil do simulador configurável para pausar telemetria e `ack`.
- **Passos:** interromper telemetria; medir indicação offline; restaurar; criar comando e impedir resposta até o timeout.
- **Resultado esperado:** dispositivo fica offline em até 20 s; restauração de telemetria recupera online; comando sem resposta não altera estado confirmado e termina `TIMEOUT`; eventos correspondentes são registrados.
- **Medições:** tempo até offline, tempo de recuperação e tempo até timeout.
- **Evidências:** horários da última leitura, captura de offline, comando e eventos.
- **Requisitos:** RF14–RF15, RNF05, RNF09, RB05.

### C6 — Rejeitar chave, comando ou telemetria inválidos

- **Pré-condições:** identificadores válidos conhecidos; massa de teste isolada.
- **Passos:** enviar telemetria sem chave, com chave errada, umidade fora do intervalo e campo obrigatório ausente; solicitar comando sem token e com corpo inválido; enviar `ack` para comando/dispositivo incompatível; configurar limiar final menor ou igual ao inicial.
- **Resultado esperado:** cada entrada é rejeitada com código coerente e mensagem sem informação sensível; nenhum dado inválido é persistido; configuração inválida não substitui a anterior.
- **Evidências:** requisições/respostas sanitizadas e consulta que demonstre ausência de persistência.
- **Requisitos:** RF03, RF05, RF10–RF11, RNF01–RNF02, RNF04.

### C7 — Comprovar isolamento entre usuários

- **Pré-condições:** usuários A e B, cada qual com setor, dispositivo, leitura e comando próprios.
- **Passos:** autenticado como A, tentar ler/alterar dados de B por interface, API e acesso direto permitido pelo cliente; repetir de B para A; testar chave do dispositivo A em rota do dispositivo B.
- **Resultado esperado:** todas as tentativas cruzadas são negadas; dados originais permanecem inalterados; os acessos legítimos continuam funcionando.
- **Evidências:** respostas negadas, testes das regras e consultas finais de integridade.
- **Requisitos:** RF01, RF04, RF07, RNF01, RNF03, RB06.

## 4 Métricas e cálculo

| Métrica | Cálculo/registro | Unidade | Meta |
|---|---|---|---|
| Aprovação de cenários | `cenários aprovados / 7 × 100` | % | 100% dos essenciais |
| Cobertura de RF essenciais | `RF essenciais verificados / RF essenciais totais × 100` | % | 100% |
| Correção de transições | `transições observadas corretas / transições previstas × 100` | % | 100% |
| Latência de comando | `t_ack - t_comando` por comando; informar mínimo, mediana e máximo | s | local `<= 5`; publicado `<= 10` |
| Latência de telemetria | `t_ui - t_api` por leitura; informar mínimo, mediana e máximo | s | local `<= 5`; publicado `<= 15` |
| Detecção de offline | `t_indicação_offline - t_última_telemetria` | s | `<= 20` |
| Falhas tratadas | contagem por tipo e comportamento observado | quantidade | todas as falhas previstas detectadas sem corrupção |
| Comandos duplicados | comandos excedentes para a mesma transição | quantidade | 0 |

Não arredondar medições individuais antes do cálculo. Informar número de observações. Se houver poucas repetições, apresentar os valores observados sem inferência estatística.

## 5 Critérios de aceitação do produto

- C1 a C7 aprovados em ambiente local.
- Cenários essenciais executados no ambiente publicado quando ele estiver disponível; indisponibilidade externa deve ser registrada separadamente.
- Nenhum comando automático duplicado.
- Nenhuma mudança do estado confirmado antes de confirmação positiva.
- Nenhum acesso cruzado entre usuários.
- Credenciais inválidas e mensagens fora do esquema rejeitadas sem persistência.
- Limites de latência atendidos conforme o ambiente.
- Build web, pacote Android cloud e pacote Android local concluídos sem erro crítico.

## 6 Tabela de resultados a preencher

> Preencher somente após a execução. Use links/caminhos para evidências versionadas e não inclua tokens, chaves ou dados pessoais.

| Execução | Ambiente | Commit/versão | Data/hora | Cenário | Resultado (Aprovado/Falhou) | Medições | Requisitos cobertos | Evidência | Falha/observação |
|---|---|---|---|---|---|---|---|---|---|
| [E01] | [Local/Publicado] | [hash] | [AAAA-MM-DD hh:mm] | C1 | [ ] | [n/a] | [ ] | [ ] | [ ] |
| [E02] | [Local/Publicado] | [hash] | [AAAA-MM-DD hh:mm] | C2 | [ ] | [latências] | [ ] | [ ] | [ ] |
| [E03] | [Local/Publicado] | [hash] | [AAAA-MM-DD hh:mm] | C3 | [ ] | [latências] | [ ] | [ ] | [ ] |
| [E04] | [Local/Publicado] | [hash] | [AAAA-MM-DD hh:mm] | C4 | [ ] | [comandos/transições] | [ ] | [ ] | [ ] |
| [E05] | [Local/Publicado] | [hash] | [AAAA-MM-DD hh:mm] | C5 | [ ] | [tempos] | [ ] | [ ] | [ ] |
| [E06] | [Local/Publicado] | [hash] | [AAAA-MM-DD hh:mm] | C6 | [ ] | [falhas tratadas] | [ ] | [ ] | [ ] |
| [E07] | [Local/Publicado] | [hash] | [AAAA-MM-DD hh:mm] | C7 | [ ] | [tentativas negadas] | [ ] | [ ] | [ ] |

## 7 Síntese para o capítulo do TCC

Após os testes, apresentar:

1. configuração e versão avaliadas;
2. tabela consolidada de cenários;
3. métricas por ambiente, sem misturá-las;
4. falhas encontradas e correções realizadas;
5. requisitos não atendidos, se houver;
6. resposta limitada à pergunta de pesquisa;
7. limitações da simulação e próximos passos com hardware físico.
