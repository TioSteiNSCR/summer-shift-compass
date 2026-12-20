# Roadmap

Pedido de 20/12 (arquivo "Crie/atualize a aplicação web completa"):

- [x] Simulação: seletor de mês, folgas marcáveis, pior (16h) e melhor (20h) cenário em 3 cards, alerta de 288h, "Limpar Simulação" — não depende da nuvem.
- [x] Ciclo de 4 dias como padrão para novos cadastros.
- [ ] Conexão com o Supabase do usuário + sincronização no login — decidido em 20/12: login protegido (Supabase Auth por matrícula, PIN 6+, cada militar só altera os próprios dados). Passos: (1) script SQL para o usuário rodar no Supabase dele; (2) código do app depois que o script rodar.
- [ ] Permutas automáticas entre militares (solicitar, aceitar, recusar) — depende da nuvem.
- [ ] Escalados do Dia (todos os militares por situação) — depende da nuvem.
- [x] Navegação do celular: Início, Escala, Simulação, Permutas e "Mais" (Registrar Extra, Finanças, Checklist, Perfil).
- [ ] Colocar "Escalados do Dia" na barra quando a nuvem estiver pronta.
