# Treinamento da Aura

## Visao geral

Neste projeto, "treinar a Aura" significa principalmente enriquecer contexto, conhecimento local e conectores de dados. O objetivo nao e treinar um modelo do zero, e sim melhorar a resposta da assistente com memoria e fontes controladas pelo projeto.

## Onde alimentar a Aura

### Base de conhecimento

Arquivo:

`server/data/aura_knowledge.json`

Estrutura basica:

```json
{
  "entries": [
    {
      "id": "meu_topico",
      "title": "Titulo do conhecimento",
      "tags": ["tag1", "tag2"],
      "content": "Texto que a Aura pode usar para responder."
    }
  ]
}
```

Use para colocar:

- explicacoes do produto
- FAQ
- argumentos comerciais
- instrucoes internas
- tom de voz da marca

### Conectores de API

Arquivo:

`server/data/aura_api_connectors.json`

Estrutura basica:

```json
{
  "connectors": [
    {
      "id": "wikipedia_summary_pt",
      "name": "Wikipedia Summary PT",
      "description": "Busca resumo em portugues",
      "enabled": false,
      "method": "GET",
      "url": "https://pt.wikipedia.org/api/rest_v1/page/summary/{query}",
      "headers": {
        "Accept": "application/json"
      },
      "extract_path": "extract",
      "timeout_seconds": 15
    }
  ]
}
```

Use conectores para:

- clima
- noticias
- agenda
- ERP
- CRM
- banco interno
- automacao residencial

## Endpoints do brain

### Status

`GET /api/brain/status`

### Conhecimento

- `GET /api/brain/knowledge`
- `POST /api/brain/knowledge`

Payload exemplo:

```json
{
  "title": "Uso em reunioes",
  "content": "A Aura pode ajudar a abrir reunioes, registrar decisoes e organizar proximos passos.",
  "tags": ["reuniao", "produtividade", "trabalho"]
}
```

### Conectores

- `GET /api/brain/connectors`
- `POST /api/brain/connectors`
- `POST /api/brain/connectors/invoke`

Payload de conector:

```json
{
  "id": "minha_api_resumo",
  "name": "Minha API de Resumo",
  "description": "Busca um resumo por texto",
  "enabled": true,
  "method": "GET",
  "url": "https://minha-api.exemplo/resumo/{query}",
  "headers": {
    "Authorization": "Bearer ${MINHA_API_KEY}"
  },
  "extract_path": "data.summary",
  "timeout_seconds": 15
}
```

Payload de teste:

```json
{
  "connector_id": "wikipedia_summary_pt",
  "query": "Sao Paulo"
}
```

## Evolucao recomendada

### Etapa 1

Popular `aura_knowledge.json` com:

- produto
- suporte
- vendas
- onboarding
- rotina de uso

### Etapa 2

Popular `aura_api_connectors.json` com APIs que mudam no tempo:

- clima
- noticias
- tarefas
- agenda
- chamados

### Etapa 3

Quando a base estiver madura:

- memoria por usuario
- ranking de respostas
- busca semantica
- painel administrativo

## Cuidados

- salve os JSONs em UTF-8 sem BOM
- teste conectores antes de habilitar
- documente novas fontes de dados junto com a feature que as usa
