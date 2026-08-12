# API de irrigação

Backend Express/TypeScript que recebe telemetria, cria comandos manuais ou automáticos e só altera o estado confirmado da válvula depois do `ack` do dispositivo.

## Execução local

Requer Node.js 20 ou superior.

```powershell
cd server
npm install
$env:AUTH_MODE="demo"
$env:PERSISTENCE_MODE="memory"
$env:DEMO_DEVICE_KEY="replace-this-local-key"
npm run dev
```

No modo demo, o aplicativo usa `Authorization: Bearer demo:demo-user`. Esse modo falha deliberadamente quando `NODE_ENV=production`. O dispositivo usa `X-Device-Key`; apenas o SHA-256 da chave fica na persistência.

```powershell
npm test
npm run build
```

## Firebase e produção

Defina `AUTH_MODE=firebase` e `PERSISTENCE_MODE=firestore`. Localmente, o Firebase Admin aceita Application Default Credentials; mantenha o arquivo de credencial fora do repositório. Na Vercel, cadastre `FIREBASE_PROJECT_ID` e o JSON integral da conta de serviço em `FIREBASE_SERVICE_ACCOUNT_JSON` como variáveis secretas. O conteúdo é validado em memória e nunca deve ser colocado em `.env` versionado, comando, log ou painel público. Para emuladores, configure `FIRESTORE_EMULATOR_HOST` e `FIREBASE_AUTH_EMULATOR_HOST` conforme a documentação do Firebase.

Com **Root Directory = `server`** na Vercel, `api/index.ts` exporta o Express e `vercel.json` preserva todos os caminhos. Essa é a configuração suportada por este módulo isolado. Os encaminhadores em `/api` existem para uma futura configuração de workspace; publicar pela raiz exigiria também instalar as dependências do backend pelo `package.json` principal.

Para cadastrar um dispositivo no Firestore sem guardar sua chave em texto puro:

```powershell
$env:AUTH_MODE="firebase"
$env:PERSISTENCE_MODE="firestore"
$env:OWNER_UID="uid-do-usuario"
$env:SITE_ID="setor-01"
$env:DEVICE_ID="esp32-01"
$env:DEVICE_NAME="Irrigação do canteiro"
$env:DEVICE_KEY="uma-chave-longa-e-aleatoria"
npm run provision:device
```

Os documentos públicos ficam em `users/{uid}/devices/{deviceId}` com `latestTelemetry`, `confirmedValveState`, `requestedValveState` e `automation` separados. O hash secreto fica exclusivamente em `deviceCredentials/{deviceId}`. Leituras, comandos e eventos usam documentos próprios nas subcoleções previstas no projeto.

Para criar somente o dispositivo de demonstração no Firestore, use uma chave forte inédita e execute `npm run seed:firestore` com `DEMO_DEVICE_KEY`, `DEMO_USER_ID`, `DEMO_SITE_ID` e `DEMO_DEVICE_ID`. O seed é idempotente: se o dispositivo existir, não sobrescreve dados nem gira a chave. Não existe endpoint público de provisionamento.

O contrato completo está em [`../docs/api/openapi.yaml`](../docs/api/openapi.yaml).
