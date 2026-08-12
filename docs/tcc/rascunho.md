# Aplicativo mobile para monitoramento e controle de irrigação com integração IoT simulada

> **Status:** rascunho de trabalho. Trechos entre colchetes dependem de confirmação bibliográfica, institucional ou de resultados futuros. Nenhum resultado experimental foi antecipado.

## Pergunta de pesquisa

Em que medida uma aplicação mobile integrada a um dispositivo IoT simulado, por meio de uma interface padronizada, consegue executar os principais fluxos de monitoramento e controle de irrigação previstos para pequenos produtores?

## Objetivos

### Objetivo geral

Desenvolver e avaliar a adequação funcional de uma aplicação mobile para monitoramento e controle de irrigação, integrada a um dispositivo IoT simulado por meio de uma API JSON, visando à futura substituição do simulador por um ESP32.

### Objetivos específicos

1. Identificar requisitos e lacunas de sistemas correlatos de monitoramento e controle de irrigação.
2. Projetar uma arquitetura independente do hardware e documentar seu contrato de integração.
3. Refatorar o protótipo mobile e implementar backend, simulador e persistência.
4. Implementar controle manual e automático por limiares de umidade.
5. Verificar a adequação funcional do produto por cenários, métricas e demonstração ponta a ponta.

## 1 Introdução

A agricultura familiar possui papel relevante no desenvolvimento rural brasileiro e na produção de alimentos, mas opera em contextos marcados por restrições de recursos, infraestrutura e acesso a tecnologias. Estudos sobre agricultura familiar e segurança alimentar ajudam a situar esse contexto e a relação entre produção, abastecimento e desenvolvimento rural (BUAINAIN; GARCIA; VIEIRA, 2016; MATTEI, 2017; LIMA; SILVA; IWATA, 2019; DOMENE et al., 2023). A redação final deverá delimitar esse panorama ao estado de Roraima com fonte estatística oficial específica, ainda não incorporada a este rascunho.

Na irrigação, o emprego racional da água depende do acompanhamento das condições do cultivo e de decisões coerentes com a necessidade hídrica. Trabalhos sobre produtividade da água, irrigação deficitária e gestão de precisão indicam a importância de monitorar e controlar o uso desse recurso (JESUS et al., 2017; COELHO et al., 2020; SILVA et al., 2020). Esses estudos fundamentam o problema geral, mas não autorizam, por si só, afirmações locais sobre produtores de Roraima; tais afirmações deverão ser apoiadas por dados regionais verificáveis.

Soluções baseadas em sensores, microcontroladores e comunicação em rede podem aproximar a informação do usuário e automatizar parte da irrigação. Entretanto, a construção simultânea de hardware, firmware, aplicação, serviços de dados e mecanismos preditivos ampliaria o risco e o prazo do projeto. Este trabalho adota um recorte compatível com um curso de Análise e Desenvolvimento de Sistemas: desenvolver e avaliar o software e o contrato de integração, enquanto o dispositivo físico é representado por um simulador determinístico.

O produto proposto é uma aplicação mobile para cadastrar setores de cultivo, acompanhar umidade, temperatura, estado da válvula e conectividade, solicitar abertura ou fechamento manual e configurar uma automação por limiares de umidade. O aplicativo se comunica com uma API HTTP/JSON. Um simulador externo publica telemetria, consulta comandos e confirma o estado aplicado. Como aplicativo e dispositivo dependem do mesmo contrato público, um ESP32 poderá substituir o simulador em trabalho futuro sem exigir alteração conceitual do aplicativo.

O diferencial defendido não é o emprego isolado de Arduino, ESP32 ou sensores, nem uma alegação genérica de baixo custo. A contribuição está na combinação de uma aplicação mobile focada nos fluxos essenciais, uma arquitetura desacoplada do hardware, um protocolo documentado e uma verificação funcional ponta a ponta em ambiente simulado. Assim, pergunta-se: **em que medida uma aplicação mobile integrada a um dispositivo IoT simulado, por meio de uma interface padronizada, consegue executar os principais fluxos de monitoramento e controle de irrigação previstos para pequenos produtores?**

O escopo exclui modelos preditivos, aplicação web administrativa, previsão meteorológica, agendamento por horário, firmware, construção e ensaio de hardware físico, MQTT, LoRa e coleta formal com participantes. O painel do simulador é apenas um instrumento técnico de teste e demonstração, não um segundo produto administrativo.

## 2 Fundamentação teórica

### 2.1 Agricultura familiar, segurança alimentar e recorte regional

A fundamentação deverá relacionar agricultura familiar, desenvolvimento rural e segurança alimentar, preservando a distinção entre esses conceitos. Mattei (2017) e Lima, Silva e Iwata (2019) são referências iniciais para o papel e a diversidade da agricultura familiar no Brasil. Buainain, Garcia e Vieira (2016), Belletti (2021) e Domene et al. (2023) contribuem para discutir o desafio alimentar como fenômeno social, econômico e territorial. A versão final deverá incorporar estatísticas oficiais recentes de Roraima e explicitar a população a que o produto pretende ser pertinente, sem afirmar que houve validação direta com produtores.

### 2.2 Irrigação e gestão da água

O uso sustentável da água exige considerar eficiência, produtividade e escassez. Pereira ([ano a confirmar]) oferece conceitos e indicadores a serem revisados no texto integral. Jesus et al. (2017) comparam produtividade da água em sistemas de gotejamento e aspersão, enquanto Coelho et al. (2020) tratam de irrigação com déficit regulado em fases do cultivo da bananeira. Esses trabalhos serão usados para fundamentar a relevância do monitoramento, e não para prescrever parâmetros agronômicos universais.

### 2.3 IoT e monitoramento aplicado à irrigação

No produto, IoT é entendida como a integração entre um dispositivo capaz de coletar/aplicar estados e um serviço de software que recebe telemetria e envia comandos. Silva et al. (2020) situam irrigação, gestão, monitoramento e precisão no contexto da agricultura 4.0. A fundamentação técnica final deverá acrescentar fontes primárias ou documentação oficial sobre autenticação, comunicação HTTP/JSON e persistência, evitando depender apenas de páginas comerciais.

### 2.4 Arquitetura desacoplada, API e simulação

O desacoplamento é obtido quando aplicativo e dispositivo não dependem da implementação interna um do outro, mas de mensagens e estados documentados. O contrato deve definir telemetria, comandos, confirmações, erros e autenticação. A OpenAPI será usada para descrever os endpoints e os esquemas públicos. A simulação funciona como método de desenvolvimento e verificação: reproduz leituras, mudança de umidade, estado da válvula, ausência de resposta e credenciais inválidas de forma controlada e repetível. Ela não demonstra desempenho agronômico nem equivalência elétrica com um dispositivo físico.

## 3 Trabalhos correlatos

Os quatro trabalhos abaixo foram selecionados pela proximidade temática e tiveram seus textos integrais conferidos no Zotero. A auditoria permitiu confirmar autoria, instituição, arquitetura e procedimentos relevantes, com exceção do ano de Vidi e Corino e do ano de Bissacotti, que permanecem sem atribuição. A comparação diferencia o foco de cada trabalho e evita tratar como equivalentes ensaios físicos, testes controlados e a simulação de integração proposta neste TCC.

### 3.1 Vidi e Corino

Maicon Vidi e Marcos Corino, do Instituto Federal de Educação, Ciência e Tecnologia do Rio Grande do Sul (IFRS), Campus Veranópolis, apresentam *Desenvolvimento de um sistema embarcado para monitoramento e controle de irrigação em ambientes de produção de alimentos* [ano não identificado]. A solução emprega ESP8266, comunicação MQTT entre o dispositivo e o servidor, API REST entre o aplicativo e o servidor, aplicativo Android em Kotlin e serviços executados com Docker/AWS. O protótipo foi submetido a testes em ambiente controlado. Os autores registram que a avaliação em campo foi inviabilizada pelas chuvas ocorridas no Rio Grande do Sul em 2024. O trabalho confirma a viabilidade de uma arquitetura completa com hardware físico, enquanto o presente TCC concentra a verificação no software, no contrato de integração e nos estados de comando por meio de um dispositivo simulado.

### 3.2 Jardim

Eduardo Duarte Xavier de Brito, Igor José Ribeiro dos Santos e Maria Raquel Cordeiro Santos desenvolveram, no curso de Engenharia de Software do IFPE Campus Belo Jardim, em 2024, o trabalho *Desenvolvimento e aplicação de um sistema de monitoramento de umidade do solo com sensores à base de gesso e integração com IoT*. “Belo Jardim” identifica o campus, e não um autor. A solução utiliza sensor de umidade à base de gesso, ESP32, ThingsBoard e MQTT, além de aplicativo Kotlin com comunicação Bluetooth para consulta offline. Seu foco é o monitoramento da umidade. Em contraste, o produto deste TCC inclui o ciclo de comando da válvula, confirmações e automação por limiares, sem construir o sensor físico.

### 3.3 Bissacotti

Emanuel Fagan Bissacotti e Alessandro André Mainardi de Oliveira, da Universidade Franciscana (UFN), em Santa Maria [ano não identificado], apresentam *Estação de irrigação com monitoramento solo/ar e gerenciamento via aplicativo*. A estação usa ESP32, DHT11 e FC-28, comunica-se por MQTT, persiste dados no Firebase e oferece aplicativo com controle manual e automático. O protótipo foi avaliado durante cinco dias em um cultivo de manjericão. Trata-se do correlato funcionalmente mais próximo, pois integra monitoramento, aplicativo e atuação física. O diferencial buscado neste TCC está na formalização de uma interface HTTP/JSON substituível, na separação entre estado solicitado e confirmado e na avaliação reproduzível de falhas e transições, ainda que sem ensaio agronômico.

### 3.4 Nascimento

Victor Rodrigues Nascimento apresenta *Desenvolvimento de software e hardware de baixo custo para gerenciamento da irrigação*, trabalho do Bacharelado em Agronomia da Universidade Federal de Alagoas, Campus de Engenharias e Ciências Agrárias (UFAL/CECA), Rio Largo, 2022. O estudo aproxima software e hardware de baixo custo para o gerenciamento da irrigação. No presente TCC, o baixo custo não será tratado como contribuição comprovada, pois não haverá levantamento econômico nem construção física; a comparação é usada para evidenciar o recorte em software, protocolo e simulação.

### 3.5 Síntese comparativa a completar

| Trabalho | Monitoramento/controle | Hardware e comunicação | Aplicativo | Forma de avaliação | Relação com o produto proposto |
|---|---|---|---|---|---|
| Vidi e Corino [s.d.] | Monitoramento e controle de irrigação | ESP8266; MQTT dispositivo-servidor; REST aplicativo-servidor; Docker/AWS | Android/Kotlin | Testes controlados; campo inviabilizado pelas chuvas no RS em 2024 | Arquitetura física completa; este TCC formaliza o contrato e testa a integração simulada |
| Brito, Santos e Santos (2024) | Monitoramento de umidade do solo | Sensor de gesso; ESP32; ThingsBoard/MQTT; Bluetooth offline | Kotlin | Texto integral conferido; resultados devem ser citados apenas com paginação revisada | Correlato centrado em monitoramento; este TCC acrescenta comando confirmado e automação por limiares |
| Bissacotti e Oliveira [s.d.] | Solo/ar; controle manual e automático | ESP32, DHT11 e FC-28; MQTT; Firebase | Aplicativo de gerenciamento | Ensaio físico de cinco dias com manjericão | Correlato mais próximo; este TCC enfatiza contrato substituível, estados e falhas reproduzíveis |
| Nascimento (2022) | Gerenciamento da irrigação | Software e hardware de baixo custo | Componente de software declarado no título | Texto integral conferido; síntese quantitativa não incorporada | Este TCC não reivindica baixo custo e restringe a contribuição ao software/protocolo |
| Produto proposto | Umidade, temperatura, válvula, conectividade e controle manual/automático | Dispositivo simulado; HTTP/JSON; futuro ESP32 fora do escopo | Mobile | Sete cenários funcionais sem participantes | Contrato OpenAPI, separação solicitado/confirmado e simulação determinística |

## 4 Metodologia

O trabalho caracteriza-se como pesquisa aplicada, na modalidade de inovação tecnológica, pois busca produzir e verificar um artefato de software destinado a um problema concreto. O desenvolvimento será incremental, com levantamento de requisitos, projeto da arquitetura, implementação, integração e avaliação funcional. A referência metodológica geral será Prodanov e Freitas (2013), após conferência da edição utilizada.

A primeira etapa consolida o problema, os objetivos, os trabalhos correlatos e os requisitos. A segunda define os componentes, o modelo de dados e o contrato HTTP/JSON. A terceira implementa a aplicação mobile, a API, a persistência e o simulador. A quarta executa testes unitários e de integração. A quinta realiza a avaliação por sete cenários reproduzíveis, descritos em `docs/avaliacao.md`.

O simulador representará um dispositivo com sensor de umidade, sensor de temperatura e válvula. Ele publicará telemetria, consultará comandos pendentes e confirmará o estado aplicado. Perfis determinísticos permitirão reproduzir solo seco, aumento de umidade durante irrigação, alcance do limiar final, dispositivo offline, comando sem resposta e chave inválida. Os valores iniciais de demonstração serão 35% para iniciar, 45% para interromper e 120 segundos de duração máxima.

A avaliação será estritamente técnica e funcional, sem participantes. Serão medidos aprovação dos cenários, correção das transições, latência de comando/confirmação, latência de telemetria/visualização, falhas detectadas e cobertura dos requisitos. O modelo ISO/IEC 25010:2023 será usado somente para enquadrar adequação funcional, após consulta à norma ou a uma fonte autorizada. Não serão feitas conclusões sobre experiência de uso, aceitação social, economia de água, aumento de produtividade ou desempenho em campo.

## 5 Estrutura do produto

O produto possui quatro elementos principais:

1. **Aplicativo mobile React/TypeScript/Capacitor:** autenticação, cadastro de setor, associação de dispositivo, painel, histórico, comandos e configuração automática.
2. **API Express:** valida identidade do aplicativo ou chave do dispositivo, recebe telemetria, registra comandos, entrega o próximo comando e recebe confirmações.
3. **Firestore e Firebase Authentication:** persistem dados por usuário e autenticam o aplicativo; regras e testes devem impedir acesso entre usuários.
4. **Simulador Node.js:** reproduz o dispositivo, permite ajustar condições de teste e utiliza o mesmo contrato reservado ao futuro ESP32.

O estado solicitado da válvula será mantido separado do estado confirmado. Um comando poderá estar em `PENDING`, `ACKNOWLEDGED`, `REJECTED`, `FAILED` ou `TIMEOUT`. A automação abrirá a válvula quando a umidade for menor ou igual ao limiar inicial e a fechará ao alcançar o limiar final ou a duração máxima. O sistema exigirá limiar final maior que o inicial e não criará comandos automáticos duplicados.

Os requisitos completos estão em `docs/requisitos.md`; os diagramas, em `docs/diagramas.md`; e o protocolo de avaliação, em `docs/avaliacao.md`.

## 6 Avaliação funcional

A avaliação será realizada em ambiente local e, quando disponível, em ambiente publicado. Cada cenário terá pré-condições, passos, resultado esperado, evidência e medição. Os sete cenários cobrem: autenticação e cadastro; telemetria e histórico; comando manual; automação por limiar; indisponibilidade; entradas inválidas; e isolamento entre usuários.

Os resultados somente serão escritos após a execução registrada dos testes. A análise deverá responder quais fluxos foram concluídos, quais requisitos foram cobertos, quais tempos foram observados e quais limitações permaneceram. Falhas deverão ser apresentadas, não ocultadas, juntamente com sua causa conhecida e impacto. A simulação será reconhecida como limitação: ela verifica o comportamento do software e do protocolo, mas não substitui ensaios de sensor, válvula, rede rural, consumo energético ou irrigação real.

## 7 Considerações finais — roteiro para redação após os testes

A versão final deverá:

- retomar a pergunta de pesquisa e respondê-la apenas com os dados coletados;
- sintetizar os cenários aprovados e não aprovados;
- relacionar os achados aos objetivos específicos;
- delimitar a contribuição do contrato e da integração simulada;
- registrar limitações da ausência de hardware físico e de participantes;
- indicar como trabalhos futuros a implementação em ESP32, os ensaios de campo e a avaliação com produtores, sem apresentá-los como entregas deste TCC.

## Referências preliminares citadas

As referências completas e as pendências de metadados estão registradas em `docs/matriz-referencias.md`. Antes da submissão, todas as entradas citadas deverão ser conferidas no documento original e formatadas segundo a norma adotada pela instituição.
