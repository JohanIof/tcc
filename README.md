# Irrigação Inteligente

Aplicativo mobile para monitoramento e controle de irrigação com integração IoT simulada, desenvolvido como Trabalho de Conclusão de Curso em Análise e Desenvolvimento de Sistemas no IFRR.

## Contribuição e recorte

O produto combina aplicativo simples, arquitetura desacoplada, contrato HTTP/JSON documentado e validação ponta a ponta com um dispositivo substituível. IA, firmware, hardware físico, MQTT, previsão meteorológica e aplicação web administrativa não fazem parte do escopo.

## Componentes

- `src/`: aplicativo React/TypeScript empacotável com Capacitor;
- `server/` e `api/`: API Express para execução local e Vercel;
- `simulator/`: dispositivo IoT determinístico e painel de controle local;
- `docs/api/openapi.yaml`: contrato público OpenAPI 3.1;
- `docs/`: requisitos, diagramas, protocolo de avaliação, rascunho acadêmico e referências;
- `firestore.rules`: isolamento por usuário e escrita do dispositivo exclusiva do backend.

## Execução local rápida

Requer Node.js 22 ou superior.

```bash
npm ci
npm --prefix server ci
npm --prefix simulator ci

npm --prefix server run dev
npm --prefix simulator run dev
npm run dev
```

No modo demonstração, use `demo@irrigacao.local` e qualquer senha com pelo menos seis caracteres. O backend usa `Bearer demo:demo-user` apenas fora de produção. O dispositivo inicial é `demo-device-001` e a chave local de exemplo deve ser alterada fora do repositório.

Copie os três arquivos `.env.example` para arquivos locais não versionados e ajuste quando necessário. Nenhuma credencial real deve ser adicionada ao Git.

## Verificação

```bash
npm run typecheck
npm run build:all
npm run test:all
npm audit
npm --prefix server audit --omit=dev
npm --prefix simulator audit --omit=dev
```

Os testes da API verificam credenciais inválidas, telemetria, estados de comando, automação por histerese, duração máxima, timeout, offline, isolamento e validade do OpenAPI. Os testes do simulador cobrem os cenários determinísticos.

## Firebase e Vercel

O modo cloud exige um projeto Firebase, variáveis públicas do aplicativo, `AUTH_MODE=firebase`, `PERSISTENCE_MODE=firestore`, `FIREBASE_PROJECT_ID` e `FIREBASE_SERVICE_ACCOUNT_JSON` armazenado como segredo no Vercel. O dispositivo é provisionado por `npm --prefix server run seed:firestore`; não há endpoint público de criação de credenciais.

Para testar Authentication e Firestore localmente, inicie a Local Emulator Suite conforme `firebase.json` e use `VITE_USE_FIREBASE_EMULATORS=true`.

Consulte [server/README.md](server/README.md), [simulator/README.md](simulator/README.md) e [docs/api/README.md](docs/api/README.md) para detalhes.

## Documentação do TCC

- [Rascunho acadêmico](docs/tcc/rascunho.md)
- [Requisitos e rastreabilidade](docs/requisitos.md)
- [Protocolo de avaliação](docs/avaliacao.md)
- [Diagramas](docs/diagramas.md)
- [Matriz de referências](docs/matriz-referencias.md)

Resultados de avaliação ainda não executados permanecem explicitamente em branco; o repositório não antecipa resultados científicos.
