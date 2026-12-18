# Controle OPverao

Crie uma aplicação web completa, responsiva (foco mobile-first) e moderna em português (Brasil) para controle de serviços extras, escalas e permutas dos cadetes/militares do CBMPB (Corpo de Bombeiros Militar da Paraíba) na Operação Verão.

### 1. Arquitetura Sem Banco de Dados (Hospedagem Gratuita)

- A aplicação deve ser 100% front-end (HTML/CSS/JS ou React/Vite), pronta para hospedagem estática gratuita (GitHub Pages, Netlify, Vercel).

- **NÃO utilize banco de dados externo ou backend.**

- Toda a persistência deve ser feita via **localStorage**, isolando os dados de cada usuário pela chave da sua **Matrícula Militar**.

- Inclua obrigatoriamente nas configurações/perfil uma área de **Backup e Restauração**:

  - Botão **"Exportar Meus Dados (Backup .json)"** para baixar um arquivo com todos os extras, permutas e configurações daquela matrícula.

  - Botão **"Importar Backup (.json)"** para restaurar os dados em outro celular ou navegador.

### 2. Identidade Visual, UX & Rodapé

- Tema: Militar moderno e profissional (azul-marinho institucional #0F1E36, vermelho bombeiro #C8102E, dourado #D4AF37 para destaques de dias majorados e cinza-claro #F4F6F9 de fundo).

- Layout limpo com navegação por abas inferiores no celular (e lateral no desktop): "Início / Dashboard", "Calendário & Escala", "Registrar Extra", "Permutas" e "Previsão Financeira".

- **Rodapé Fixo/Discreto:** Exibir obrigatoriamente em todas as telas (incluindo a tela de login) o texto: **"Desenvolvido por Aguiar"**.

### 3. Autenticação Local por Matrícula

- Tela de login e cadastro simples usando **Matrícula Militar** + **PIN/Senha** (validados e salvos localmente no navegador).

- Aviso discreto abaixo do botão de login: *"Seus dados ficam salvos neste dispositivo. Use a opção Backup para salvar ou transferir para outro celular."*

- Campos do perfil do militar: Nome de Guerra, Matrícula, Ala (Ala 1 ou Ala 2), Data de início do ordinário (ex: 19/12/2026 ou 20/12/2026) e Meta Financeira Mensal/Total (ex: R$ 9.000,00).

### 4. Regras de Negócio & Cálculos (CBMPB)

- **Valor da Hora Extra (editável nas configurações):**

  - Hora Normal (Segunda a Quinta): **R$ 15,97 / hora**

  - Hora Majorada (Sextas, Sábados, Domingos e Feriados — como 25/12 e 01/01): **R$ 20,76 / hora**

- **Teto Mensal:** Limite de **288 horas extras por mês** (mostrar barra de progresso no dashboard alertando quando estiver perto do limite).

- **Regra de Pagamento (Diferimento):** Serviços trabalhados em um mês entram para pagamento no **último dia útil do mês seguinte** (ex: trabalhado em Dezembro -> pago em 30/Janeiro; Janeiro -> pago em 28/Fevereiro; Fevereiro -> pago em 30/Março).

- **Ciclo de Escala Automático (Configurável):**

  - Opção 1 (Ciclo 6 dias): 1 Ordinário -> 1 Folga -> 1 Ordinário -> 1 Folga -> 1 Extra Obrigatório -> 1 Folga.

  - Opção 2 (Ciclo 4 dias): 1 Ordinário -> 1 Folga -> 1 Extra Obrigatório -> 1 Folga.

### 5. Funcionalidades Principais

#### A) Dashboard (Início)

- Cards de resumo do mês atual:

  - Total de Horas Extras no mês (ex: `128h / 288h` com barra de progresso).

  - Valor Acumulado a Receber (separado por mês de crédito: Jan, Fev, Mar).

  - Total de Serviços Ordinários, Extras Obrigatórios, Voluntários e Permutas pendentes.

- Progresso da Meta Financeira (ex: quanto falta para atingir R$ 9.000,00).

#### B) Calendário Interativo de Escala

- Visualização mensal colorida com legenda clara:

  - **Vermelho:** Serviço Ordinário (sem extra / R$ 0,00)

  - **Verde:** Folga (possível extra voluntário)

  - **Azul:** Extra Obrigatório (remunerado)

  - **Dourado / Estrela:** Dia Majorado (sextas, sábados, domingos e feriados — R$ 20,76/h)

- Ao clicar em qualquer dia do calendário, abrir um modal rápido para:

  - Marcar o extra realizado naquele dia (16h, 18h, 20h ou hora customizada).

  - Definir o tipo (Normal ou Majorado — pré-selecionado automaticamente conforme o dia da semana/feriado).

  - Registrar se houve permuta nesse dia.

#### C) Registro de Serviços Extras (CRUD Completo)

- Formulário para adicionar/editar/excluir extras com:

  - Data do serviço

  - Local / Posto (ex: Praia da Penha, Tambaú, Cabo Branco, Guarda-Vidas)

  - Tipo: `Extra Obrigatório` ou `Extra Voluntário`

  - Quantidade de Horas Pagas (botões rápidos: `16h`, `18h`, `20h` + campo livre)

  - Classificação: `Normal (R$ 15,97/h)` ou `Majorado (R$ 20,76/h)`

  - Cálculo automático do valor em R$ e da **Data Prevista de Pagamento** (último dia útil do mês seguinte).

- Lista/tabela com filtros por mês de competência e mês de recebimento.

#### D) Controle de Permutas (Trocas de Serviço)

- Módulo dedicado para registrar permutas com colegas:

  - Tipo de permuta: `Ordinário` ou `Extra Obrigatório`

  - Direção: `Eu cobri um colega (Saldo +1)` ou `Colega me cobriu (Saldo -1)`

  - Nome/Matrícula do colega, data original e data de pagamento/compensação.

  - Status: `Pendente` ou `Quitada` (com botão para dar baixa).

  - Resumo geral mostrando exatamente com quem você está devendo ou tem crédito de serviço.

#### E) Previsão Financeira & Exportação

- Relatório consolidado mostrando quanto vai cair na conta em cada data de pagamento (ex: 30/01, 28/02, 30/03).

- Botão para **Copiar Resumo para WhatsApp** e **Exportar Relatório em CSV**.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/3c0e6f2e-8442-55a3-97e7-a9f39c0a1b4b).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
