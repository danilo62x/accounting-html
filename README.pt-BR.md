# Escritório contábil / HTML

[Read in English](./README.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE) ![Free](https://img.shields.io/badge/price-free-brightgreen)

Sistema para escritório de contabilidade em HTML + Tailwind: site público com serviços por porte, planos por regime tributário e simulador de abertura de empresa em três passos; área do escritório com carteira de clientes nos quatro regimes, calendário de obrigações acessórias com prazo legal e semáforo de vencimento, esteira de documentos que o cliente envia (com recusa motivada que devolve o item para a fila), honorários recorrentes com reajuste e inadimplência, e apuração de impostos por tributo. A competência é o eixo do sistema: trocá-la refiltra obrigações, documentos, honorários e impostos de uma vez. i18n pt-BR/en/es, PWA, dark mode.

## Destaques

- Obrigações com prazo legal e semáforo
- Esteira de documentos com recusa motivada
- Honorários com reajuste e inadimplência
- Apuração de impostos por tributo
- i18n pt-BR/en/es, PWA, dark mode

## Telas em destaque

- Obrigações: Prazo legal e status
- Cliente: Cadastro, documentos e impostos
- Documentos: Esteira e recusa
- Honorários: Recorrência e inadimplência

## Stack

- HTML5
- JavaScript
- Tailwind CSS v4
- ApexCharts

## Requisitos

- Node.js 20 ou mais novo, com npm

## Como rodar

```bash
npm install
npm run dev
```

O servidor de desenvolvimento mostra a URL local para abrir.

Conta de demonstração:

- `contador@balanco.com` / `demo123`

## Build de produção

```bash
npm run build
```

Gera o pacote de produção em `dist/`; para conferir localmente, `npm run preview`. Qualquer hospedagem estática serve; para as rotas no cliente, redirecione caminhos desconhecidos para `index.html`.
Gera as páginas e assets otimizados em `dist/`. Os arquivos HTML também funcionam servidos direto por qualquer servidor estático.

## Estrutura do projeto

```
16 HTML pages at the root
assets/
```

## Outras tecnologias

Este template também existe em outras 4 tecnologias, com as mesmas telas e a mesma identidade visual. Todas são gratuitas:

- React 19: https://github.com/danilo62x/accounting-react
- Vue 3: https://github.com/danilo62x/accounting-vue3
- Angular 19: https://github.com/danilo62x/accounting-angular
- Laravel 11: https://github.com/danilo62x/accounting-laravel

Mais templates gratuitos (painéis admin, sistemas por segmento e apps Flutter): https://github.com/danilo62x?tab=repositories

## Licença

[MIT](./LICENSE), copyright 2026 Danilo Quinelato.
