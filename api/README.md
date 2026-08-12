# Entrada Vercel no monorepositório

Os arquivos desta pasta encaminham para a mesma aplicação Express de `server/api/index.ts`. A configuração validada e recomendada na Vercel usa **Root Directory = `server`**, pois as dependências e o `vercel.json` do backend são deliberadamente isolados do aplicativo mobile.

Não publique a raiz do monorepositório sem antes transformar o projeto em um workspace npm e instalar as dependências do backend pela raiz. Isso exigiria alterar o `package.json` principal e não faz parte deste módulo.
