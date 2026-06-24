# Gestão Integrada

Sistema local de gestão financeira, compras, estoque e RH — React + TypeScript + Vite.

## Requisitos

- [Node.js](https://nodejs.org/) 18+ (recomendado 20+)
- npm

## Instalação (após clonar)

```bash
git clone https://github.com/MuriloFortes/gestao-integrada.git
cd gestao-integrada
npm install
```

O comando `npm install` cria automaticamente um **atalho na área de trabalho**:

| Sistema | Atalho |
|---------|--------|
| **macOS** | `Gestão Integrada.app` |
| **Windows** | `Gestão Integrada.vbs` |
| **Linux** | `gestao-integrada.desktop` |

### Usar o atalho

1. Clique duas vezes no ícone na área de trabalho
2. O servidor inicia **em background** (sem terminal visível)
3. O navegador abre em `http://127.0.0.1:5173`

Se já estiver rodando, apenas reabre o navegador.

### Comandos manuais

```bash
npm run launch          # Inicia servidor + abre navegador
npm run stop            # Encerra servidor em background
npm run setup:desktop   # Recria o atalho na área de trabalho
npm run dev             # Modo desenvolvimento (terminal visível)
```

Log do servidor em background: `.gestao-integrada.log`

## Desenvolvimento

```bash
npm run dev
```

## Build de produção

```bash
npm run build
npm run preview
```
