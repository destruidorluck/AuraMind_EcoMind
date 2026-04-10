# Treinamento da Aura

## Visao geral

Para a Aura ficar mais proxima de uma assistente no estilo Alexa, o caminho mais pratico neste projeto nao e treinar um modelo do zero. O que foi iniciado aqui e uma base de:

- conhecimento local editavel
- conectores de API configuraveis
- ferramentas internas para clima, horario e busca local
- fallback inteligente quando a IA principal estiver indisponivel

Isso permite evoluir a Aura aos poucos, adicionando informacoes e fontes de dados sem precisar mexer no modelo base toda vez.

## Onde alimentar a Aura

### Base de conhecimento

Arquivo:

`data/aura_knowledge.json`

Estrutura:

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

Use essa base para colocar:

- descricoes do produto
- argumentos comerciais
- fluxo de atendimento
- FAQ
- instrucoes internas
- explicacoes tecnicas
- tom de marca

### Conectores de API

Arquivo:

`data/aura_api_connectors.json`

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

Voce pode criar conectores para:

- clima
- noticias
- agenda
- ERP
- CRM
- banco de dados interno
- documentacao
- automacao residencial

## Endpoints de treinamento

### Status do brain

`GET /api/brain/status`

Mostra quantidade de conhecimentos e conectores carregados.

### Listar conhecimento

`GET /api/brain/knowledge`

### Criar conhecimento

`POST /api/brain/knowledge`

Payload:

```json
{
  "title": "Uso em reunioes",
  "content": "A Aura pode ajudar a abrir reunioes, registrar decisoes e organizar proximos passos.",
  "tags": ["reuniao", "produtividade", "trabalho"]
}
```

### Listar conectores

`GET /api/brain/connectors`

### Criar conector

`POST /api/brain/connectors`

Payload exemplo:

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

### Testar conector

`POST /api/brain/connectors/invoke`

Payload:

```json
{
  "connector_id": "wikipedia_summary_pt",
  "query": "São Paulo"
}
```

## Ferramentas internas ja iniciadas

Hoje a Aura ja tem base para:

- buscar conhecimento local
- consultar clima atual por localidade
- consultar horario por localidade
- consultar estado do Home Assistant
- responder com fallback local mais util quando o Gemini estiver sem cota

## Como evoluir daqui

### Etapa 1

Alimente `data/aura_knowledge.json` com o que a Aura precisa saber sobre:

- produto
- suporte
- vendas
- onboarding
- rotina de uso

### Etapa 2

Cadastre conectores de API para dados que mudam com o tempo:

- clima
- noticias
- tarefas
- agenda
- estoque
- chamados

### Etapa 3

Depois que a base estiver boa, faz sentido adicionar:

- memoria de usuario
- perfis por pessoa
- logs de interacao
- ranking de respostas mais usadas
- embeddings e busca semantica
- dashboard de administracao

## Importante

Esse processo e mais proximo de construir um assistente com memoria, ferramentas e contexto do que de treinar um machine learning do zero.

Se voce quiser, no proximo passo eu posso continuar com uma destas opcoes:

1. Criar memoria por usuario para a Aura lembrar nome, preferencia e contexto.
2. Criar um painel simples no frontend para cadastrar conhecimentos e APIs.
3. Integrar uma API real de clima e noticias com respostas naturais.
