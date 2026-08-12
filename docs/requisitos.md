# Requisitos e rastreabilidade

> **Convenções:** prioridade `M` = essencial ao MVP; `S` = importante, mas não bloqueia o fluxo principal. A aceitação da defesa considera um usuário, um setor, um dispositivo simulado, um sensor e uma válvula, embora o modelo permita múltiplos setores.

## Requisitos funcionais

| ID | Prioridade | Requisito | Critério verificável |
|---|---:|---|---|
| RF01 | M | Cadastrar usuário e autenticar no aplicativo. | Um usuário válido entra e recebe somente os próprios dados; credenciais inválidas são rejeitadas. |
| RF02 | M | Encerrar a sessão autenticada. | Após sair, rotas e dados protegidos deixam de ser acessíveis. |
| RF03 | M | Cadastrar, consultar e editar um setor/plantio. | O setor persiste nome e parâmetros de automação válidos e reaparece após reinício. |
| RF04 | M | Associar um dispositivo existente ao setor do usuário. | A associação válida aparece no setor; dispositivo inexistente ou não autorizado é rejeitado. |
| RF05 | M | Receber telemetria autenticada do dispositivo. | A API aceita esquema e chave válidos e registra data/hora, umidade, temperatura e válvula. |
| RF06 | M | Exibir estado atual do dispositivo. | O painel mostra última umidade, temperatura, estado confirmado da válvula e online/offline. |
| RF07 | M | Consultar histórico recente de leituras. | Leituras persistidas são apresentadas em ordem cronológica inversa, sem dados de outro usuário. |
| RF08 | M | Solicitar abertura ou fechamento manual da válvula. | A API cria um único comando `SET_VALVE` com origem manual e estado desejado. |
| RF09 | M | Entregar ao dispositivo o próximo comando pendente. | Dispositivo autenticado recebe apenas comando próprio, ainda pendente, sem duplicação concorrente. |
| RF10 | M | Registrar confirmação ou rejeição de comando. | A confirmação atualiza estado e data/hora; somente `ACKNOWLEDGED` altera o estado confirmado da válvula. |
| RF11 | M | Configurar modo automático por umidade. | Sistema aceita limiar final maior que inicial e duração máxima positiva; demais combinações são rejeitadas. |
| RF12 | M | Iniciar irrigação automática em solo seco. | Com modo automático ativo e umidade `<=` limiar inicial, é criado no máximo um comando de abertura pendente. |
| RF13 | M | Encerrar irrigação automática. | Com válvula confirmada aberta, o sistema solicita fechamento ao atingir o limiar final ou a duração máxima. |
| RF14 | M | Registrar eventos relevantes. | Umidade baixa, início/fim, falha, timeout e offline geram eventos vinculados ao usuário/dispositivo. |
| RF15 | M | Detectar dispositivo offline. | Ausência de telemetria pelo limite configurado resulta em indicação offline em até 20 segundos no perfil de teste. |
| RF16 | S | Controlar condições do simulador em painel local separado. | Operador ajusta umidade, temperatura, resposta a comandos e online/offline sem alterar o aplicativo. |

## Requisitos não funcionais

| ID | Categoria | Prioridade | Requisito | Critério verificável |
|---|---|---:|---|---|
| RNF01 | Segurança | M | Autenticar chamadas do aplicativo com Firebase ID token e chamadas do dispositivo com `X-Device-Key`. | Requisições ausentes, expiradas ou inválidas retornam erro e não persistem dados. |
| RNF02 | Segurança | M | Armazenar apenas hash da chave de dispositivo e manter credenciais administrativas fora do repositório. | Busca no histórico Git e nos arquivos versionados não encontra chaves ou `.env`; coleção de credenciais não é legível pelo cliente. |
| RNF03 | Isolamento | M | Segregar dados por `uid`. | Teste com dois usuários comprova negação de leitura/escrita cruzada. |
| RNF04 | Interoperabilidade | M | Disponibilizar contrato HTTP/JSON versionado em `/api/v1` e documentado em OpenAPI. | Especificação descreve os cinco endpoints mínimos, autenticação, esquemas, códigos de resposta e exemplos. |
| RNF05 | Integridade | M | Separar estado solicitado e estado confirmado da válvula. | Interface não apresenta comando pendente como estado físico confirmado. |
| RNF06 | Confiabilidade | M | Evitar comandos automáticos duplicados. | Leituras repetidas no mesmo estado produzem no máximo um comando de transição pendente. |
| RNF07 | Desempenho | M | Confirmar comandos no perfil de teste em até 5 s local e 10 s publicado. | Diferença entre criação e `ack` atende aos limites em cada execução registrada. |
| RNF08 | Desempenho | M | Exibir telemetria em até 5 s local e 15 s publicado. | Diferença entre recebimento da API e atualização observada atende aos limites. |
| RNF09 | Observabilidade | M | Registrar datas, estados e erros suficientes para reconstruir cada cenário. | Evidência relaciona telemetria, comando, confirmação e evento por identificadores. |
| RNF10 | Compatibilidade | M | Gerar build web e pacote Android pelo Capacitor sem erro crítico. | Comandos de build e empacotamento finalizam e o aplicativo abre no dispositivo/emulador adotado. |
| RNF11 | Reprodutibilidade | M | Oferecer perfis determinísticos no simulador. | A mesma configuração inicial e sequência de ações reproduz os estados esperados. |
| RNF12 | Manutenibilidade | S | Compartilhar esquemas/tipos do contrato entre componentes quando tecnicamente viável. | Testes de contrato detectam campos ou enumerações incompatíveis antes da integração. |

## Regras de negócio

| ID | Regra |
|---|---|
| RB01 | O limiar final deve ser estritamente maior que o limiar inicial. |
| RB02 | Os valores padrão de demonstração são 35% para abrir, 45% para fechar e 120 segundos de duração máxima. |
| RB03 | Apenas um comando automático de transição pode permanecer pendente por dispositivo. |
| RB04 | O estado confirmado da válvula só muda após confirmação positiva do dispositivo. |
| RB05 | Um comando pendente sem confirmação dentro do limite definido passa a `TIMEOUT`. |
| RB06 | Um dispositivo só acessa telemetria e comandos associados ao seu próprio identificador e chave. |
| RB07 | Estados válidos de comando: `PENDING`, `ACKNOWLEDGED`, `REJECTED`, `FAILED` e `TIMEOUT`. |
| RB08 | O painel do simulador é instrumento técnico local e não substitui o aplicativo mobile. |

## Rastreabilidade entre objetivos, requisitos e avaliação

| Objetivo específico | Requisitos principais | Cenário(s) de avaliação | Evidência prevista |
|---|---|---|---|
| OE1 — Identificar requisitos e lacunas | RF01–RF16, RNF01–RNF12 | Todos | Matriz de requisitos e quadro de correlatos revisado |
| OE2 — Projetar arquitetura e contrato | RF05, RF08–RF10; RNF01–RNF06, RNF09, RNF12 | C2, C3, C6, C7 | OpenAPI, diagramas, respostas da API e testes de contrato |
| OE3 — Implementar app, backend, simulador e persistência | RF01–RF10, RF16; RNF07–RNF11 | C1, C2, C3, C5 | Capturas, registros, builds e dados persistidos |
| OE4 — Implementar controle manual e automático | RF08–RF15; RB01–RB07 | C3, C4, C5 | Linha do tempo de telemetria, comandos, confirmações e eventos |
| OE5 — Verificar adequação funcional | Todos os requisitos essenciais | C1–C7 | Planilha/tabela de resultados e relatório de falhas |

## Cobertura dos cenários

| Cenário | Requisitos cobertos |
|---|---|
| C1 — Autenticação, setor e associação | RF01–RF04, RNF01, RNF03 |
| C2 — Telemetria e histórico | RF05–RF07, RNF04, RNF08, RNF09 |
| C3 — Controle manual confirmado | RF08–RF10, RNF05, RNF07, RNF09 |
| C4 — Automação por limiares | RF11–RF14, RNF05–RNF07, RNF11, RB01–RB04 |
| C5 — Offline e comando sem resposta | RF14–RF15, RNF05, RNF09, RB05 |
| C6 — Entradas e credenciais inválidas | RF03, RF05, RF10–RF11, RNF01–RNF02, RNF04 |
| C7 — Isolamento entre usuários | RF01, RF04, RF07, RNF01, RNF03, RB06 |
