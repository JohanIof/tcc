# Simulador IoT

Emula um sensor de umidade, temperatura e válvula usando exatamente a API pública do dispositivo. Os cenários são determinísticos:

- `normal`: variação lenta do solo; a válvula aumenta a umidade.
- `dry`: começa em 25% e seca rapidamente, acionando a automação.
- `offline`: interrompe telemetria e consulta de comandos.
- `ack-failure`: recebe o comando, mas responde `FAILED` sem mudar a válvula.

```powershell
cd simulator
npm install
$env:API_BASE_URL="http://localhost:3001"
$env:DEVICE_ID="demo-device-001"
$env:DEVICE_KEY="replace-this-local-key"
$env:SIMULATOR_RUN_ID="ensaio-01"
npm run dev
```

Abra `http://localhost:4173`. O painel permite trocar o cenário, fixar a umidade e pausar o ciclo. Use um `SIMULATOR_RUN_ID` diferente em cada ensaio para manter os identificadores de leitura idempotentes.

```powershell
npm test
npm run build
```
