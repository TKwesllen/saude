# Minha Saúde

App pessoal de dieta, corpo e treino. Site estático no GitHub Pages, dados no Supabase
(mesmo projeto e mesmo login do app de despesas).

## O que faz
- **Hoje:** calorias registradas, quanto ainda pode comer na meta, proteína, carboidrato e gordura.
- **Adicionar alimento:** busca na tabela TACO, quantidade por medida caseira, por tamanho
  (polegar, palma, bola de tênis, punho…) ou em gramas. Alimentos de rótulo podem ser cadastrados.
- **Minha dieta:** plano de refeições comparado com a meta; dá para copiar para o dia.
- **Corpo:** peso, % de gordura, cintura, gráficos e previsão de quando chega no peso meta.
- **Treino:** séries, repetições e carga, repetir treino com as cargas anteriores, evolução e recorde.

## Como a meta é calculada
- TMB: Katch-McArdle (com % de gordura) ou Mifflin-St Jeor.
- Gasto = TMB × nível de atividade. Meta = gasto − déficit (padrão 500 kcal), nunca abaixo da TMB.
- Proteína = g/kg × peso; gordura = 25% das calorias; carboidrato = o restante.

## Arquivos
- `index.html`, `style.css`, `app.js` — o app
- `calculos.js` — cálculos (meta, nutrientes, busca, tendência)
- `alimentos-base.js` — 598 alimentos (TACO 4ª ed. NEPA/UNICAMP + IBGE POF 2008-2009) com medidas caseiras (Faculdade de Nutrição/UFG)
- `supabase.sql` — tabelas `saude_*` com RLS (cada usuário só vê os próprios dados)
- `config.js` — URL e chave pública do Supabase (nunca a chave secreta)

O robô "Manter Supabase ativo" do repositório de despesas já mantém o banco acordado.
