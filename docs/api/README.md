# Contrato de integração

[`openapi.yaml`](openapi.yaml) é a fonte canônica do protocolo entre aplicativo, backend e dispositivo. O futuro ESP32 pode substituir o simulador se implementar três operações: enviar telemetria, consultar o próximo comando e confirmar o resultado.

Regras importantes:

- `readingId` torna reenvios de telemetria idempotentes.
- Um comando permanece `PENDING` e pode reaparecer na consulta até receber `ack` ou expirar.
- O dispositivo deve aplicar um `commandId` no máximo uma vez e repetir o mesmo `ack` se necessário.
- O aplicativo mostra `requestedValveState` como solicitação e `confirmedValveState` como estado efetivamente confirmado.
- A automação é configurável por dispositivo via `PATCH /devices/{deviceId}/automation`; `stopThresholdPercent` deve ser maior que `startThresholdPercent`.
- O backend cria no máximo um comando pendente por dispositivo. Um pedido repetido para o mesmo estado retorna o comando já existente.
- A detecção de offline ocorre ao consultar o estado do dispositivo. Em produção, uma consulta do aplicativo ou monitor agendado deve ocorrer para materializar o evento.

Credenciais e exemplos locais estão nos READMEs de `server/` e `simulator/`.
