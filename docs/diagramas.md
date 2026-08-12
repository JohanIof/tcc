# Diagramas do produto

Os diagramas abaixo são modelos de arquitetura e comportamento. Antes da versão final do TCC, exportar cada um como figura legível, numerar e acrescentar “Fonte: elaboração própria”.

## 1 Casos de uso

```mermaid
flowchart LR
    Produtor["Produtor"]
    Simulador["Dispositivo IoT simulado"]

    subgraph App["Aplicativo de irrigação"]
        UC1(("Autenticar-se"))
        UC2(("Gerenciar setor/plantio"))
        UC3(("Associar dispositivo"))
        UC4(("Consultar estado atual"))
        UC5(("Consultar histórico"))
        UC6(("Comandar válvula manualmente"))
        UC7(("Configurar automação por umidade"))
        UC8(("Consultar eventos e falhas"))
        UC9(("Enviar telemetria"))
        UC10(("Consultar comando pendente"))
        UC11(("Confirmar ou rejeitar comando"))
    end

    Produtor --> UC1
    Produtor --> UC2
    Produtor --> UC3
    Produtor --> UC4
    Produtor --> UC5
    Produtor --> UC6
    Produtor --> UC7
    Produtor --> UC8
    Simulador --> UC9
    Simulador --> UC10
    Simulador --> UC11
```

## 2 Componentes

```mermaid
flowchart TB
    subgraph Mobile["Aplicativo mobile — React, TypeScript e Capacitor"]
        UI["Telas e estado do aplicativo"]
        SDK["Firebase Client SDK"]
        Client["Cliente HTTP/JSON"]
    end

    Auth["Firebase Authentication"]
    Firestore[("Cloud Firestore")]

    subgraph API["Backend Express — /api/v1"]
        Authz["Autenticação e autorização"]
        Validation["Validação de esquemas"]
        Commands["Telemetria, comandos e automação"]
    end

    subgraph Device["Simulador Node.js"]
        Panel["Painel local de controle"]
        Engine["Motor determinístico"]
        DeviceClient["Cliente do protocolo do dispositivo"]
    end

    Future["Futuro ESP32 — fora do escopo"]
    Contract["Contrato OpenAPI HTTP/JSON"]

    UI --> SDK
    SDK --> Auth
    SDK --> Firestore
    UI --> Client
    Client --> Authz
    Authz --> Validation
    Validation --> Commands
    Commands --> Firestore
    Panel --> Engine
    Engine --> DeviceClient
    DeviceClient --> Authz
    Contract -. documenta .-> Client
    Contract -. documenta .-> DeviceClient
    Contract -. permite substituir .-> Future
```

## 3 Sequência da irrigação automática

```mermaid
sequenceDiagram
    autonumber
    participant S as Simulador
    participant API as API Express
    participant DB as Firestore
    participant APP as Aplicativo

    S->>API: POST telemetria (umidade <= 35%, válvula fechada)
    API->>API: Validar chave e esquema
    API->>DB: Registrar leitura e atualizar dispositivo
    API->>DB: Verificar configuração e comando pendente
    alt automação ativa e sem abertura pendente
        API->>DB: Criar SET_VALVE(open), origem automática
        API->>DB: Registrar evento de umidade baixa
    else comando já pendente
        API->>API: Não duplicar comando
    end
    DB-->>APP: Atualização de telemetria/estado solicitado
    S->>API: GET próximo comando
    API-->>S: SET_VALVE(open), commandId
    S->>API: POST ack ACKNOWLEDGED (válvula aberta)
    API->>DB: Confirmar comando e estado da válvula
    DB-->>APP: Atualização de válvula confirmada

    loop enquanto irriga
        S->>API: POST telemetria com umidade crescente
        API->>DB: Registrar leitura
    end

    alt umidade >= 45%
        API->>DB: Criar SET_VALVE(closed), motivo limiar final
    else duração >= 120 s
        API->>DB: Criar SET_VALVE(closed), motivo duração máxima
    end
    S->>API: GET próximo comando
    API-->>S: SET_VALVE(closed), commandId
    S->>API: POST ack ACKNOWLEDGED (válvula fechada)
    API->>DB: Confirmar fechamento e registrar evento
    DB-->>APP: Atualização final
```

## 4 Modelo simplificado de dados

```mermaid
erDiagram
    USER ||--o{ SITE : possui
    USER ||--o{ DEVICE : possui
    USER ||--o{ EVENT : recebe
    SITE ||--o{ DEVICE : agrupa
    DEVICE ||--o{ READING : produz
    DEVICE ||--o{ COMMAND : recebe
    DEVICE ||--|| DEVICE_CREDENTIAL : autentica

    USER {
        string uid PK
        string email
    }
    SITE {
        string siteId PK
        string uid FK
        string name
        boolean automaticEnabled
        number startThreshold
        number stopThreshold
        number maxDurationSeconds
    }
    DEVICE {
        string deviceId PK
        string uid FK
        string siteId FK
        datetime lastSeenAt
        string connectionStatus
        string confirmedValveState
        string requestedValveState
    }
    READING {
        string readingId PK
        string deviceId FK
        datetime measuredAt
        number soilMoisture
        number temperature
        string valveState
    }
    COMMAND {
        string commandId PK
        string deviceId FK
        string type
        string desiredState
        string origin
        string status
        datetime createdAt
        datetime acknowledgedAt
        string error
    }
    EVENT {
        string eventId PK
        string uid FK
        string deviceId FK
        string type
        datetime occurredAt
        string message
    }
    DEVICE_CREDENTIAL {
        string deviceId PK
        string keyHash
        boolean active
    }
```

## 5 Correspondência com o Firestore

| Entidade | Caminho lógico |
|---|---|
| Setor | `users/{uid}/sites/{siteId}` |
| Dispositivo | `users/{uid}/devices/{deviceId}` |
| Leitura | `users/{uid}/devices/{deviceId}/readings/{readingId}` |
| Comando | `users/{uid}/devices/{deviceId}/commands/{commandId}` |
| Evento | `users/{uid}/events/{eventId}` |
| Credencial do dispositivo | `deviceCredentials/{deviceId}` — somente backend |

O relacionamento entre setor e dispositivo é representado por `siteId` no documento do dispositivo. A API deve validar que `uid`, `siteId` e `deviceId` pertencem ao mesmo domínio de autorização antes de ler ou gravar dados.
