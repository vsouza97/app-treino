# App de Treino (PWA)

Responda em português (BR). O dono do projeto, Victor, muitas vezes trabalha pelo celular.

## O que é
PWA pessoal de treino de academia, inspirado em apps de "treino montado + exercícios animados + anotar carga".
Sem build e sem framework: `index.html` (CSS), `app.js` (toda a lógica), `sw.js` (cache), `manifest.json`.
Hospedagem prevista: GitHub Pages. Os dados ficam no `localStorage` (chave `treino.v1`), sem backend.

## Fonte dos exercícios
- ExerciseDB V1 grátis (AscendAPI): `https://oss.exercisedb.dev/api/v1/exercises?name=<termo>&limit=25`
- Resposta: `{ success, meta:{ total, hasNextPage, nextCursor }, data:[{ exerciseId, name, gifUrl, bodyParts, equipments, targetMuscles, secondaryMuscles, instructions }] }`
- No máximo 25 por página. A paginação por `after=<nextCursor>` é **suposição, ainda não confirmada**.
- Os GIFs (180p) vêm de `static.exercisedb.dev`; o `sw.js` faz cache deles.
- Licença: só uso pessoal/não comercial, **crédito à AscendAPI obrigatório** (já está no rodapé) e limite de uso rígido.
  Para vender o app, é preciso um plano pago (RapidAPI) ou o pacote de US$ 300 (exercisedb.gumroad.com).
- A base é em inglês; os atalhos `CHIPS` em `app.js` traduzem termos PT → EN.

## Status
MVP feito: treinos (CRUD, reordenar), busca e adição de exercícios, execução (peso e repetições por série, marcar série,
timer de descanso, "melhor carga", "última vez"), histórico com volume.
Ainda não testado contra a API real (CORS e paginação).

## Próximas ideias (fora do MVP)
Dieta (calorias, água, peso corporal), gráficos de evolução, mapa muscular, backup/sincronização.

## Testes
`node test.js` testa a lógica pura (bestOf, lastOf, newSession, finishSession).
