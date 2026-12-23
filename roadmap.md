# Roadmap

Pedido de 20/12 (arquivo "Crie/atualize a aplicação web completa"):

- [x] Simulação: seletor de mês, folgas marcáveis, pior (16h) e melhor (20h) cenário em 3 cards, alerta de 288h, "Limpar Simulação" — não depende da nuvem.
- [x] Ciclo de 4 dias como padrão para novos cadastros.
- [ ] Conexão com o Supabase do usuário + sincronização no login — código pronto em 21/12 (login protegido). O usuário rodou o script; falta ele desligar "Confirm email" no Supabase (o app detecta e, enquanto isso, funciona só no aparelho). Depois: testar no banco dele com uma matrícula de teste.
- [ ] Permutas automáticas entre militares (solicitar, aceitar, recusar) — construído; falta testar no banco real.
- [ ] Escalados do Dia (todos os militares por situação) — construído; falta testar no banco real.
- [x] Navegação do celular: Início, Escala, Simulação, Permutas e "Mais" (Registrar Extra, Finanças, Checklist, Perfil).
- [x] "Escalados do Dia" na barra do celular (aba "Do Dia").
