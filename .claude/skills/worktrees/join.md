# /worktrees join

Une una lista de worktrees o ramas en una rama destino y, si todo sale bien,
elimina los worktrees y ramas de esa lista.

Formato: `join <origen1> <origen2> ... a <destino>`. Acepta también comas y
lenguaje natural ("join x, y en main"). Un origen puede ser un nombre de rama
o una ruta como `.trees/<nombre>`.

Haz este trabajo tú mismo en la sesión actual, sin lanzar agentes. Cita todas
las rutas entre comillas: contienen espacios.

## 1. Validar todo antes de cambiar nada

- Si faltan los orígenes o el destino no está claro, pregunta. No supongas el
  destino ni tomes el último nombre como destino sin la palabra "a", "en" o
  similar.
- Con `git worktree list --porcelain` relaciona cada origen con su rama y su
  ruta. Todos los orígenes y el destino deben existir como ramas locales. No
  adivines nombres parecidos: muestra los disponibles y detente.
- El destino no puede estar en la lista. Tampoco se admite como origen `main`,
  ni la rama activa en el checkout principal, porque se eliminaría.
- Cada worktree de origen debe estar limpio (`git -C "<ruta>" status --short`)
  y sin un agente de esta sesión trabajando en él. Si no, detente y explica
  cuál y por qué: esos cambios se perderían o quedarían fuera de la unión.
- Si una rama no tiene commits propios respecto al destino, avísalo.

## 2. Elegir dónde unir

- Si el destino está activo en algún checkout, une allí. Ese checkout no debe
  tener cambios sin commit en archivos versionados ni otra unión en curso; si
  los tiene, detente e informa. No hagas stash, reset ni commit de esos cambios.
- Si no está activo en ninguno, crea un worktree temporal:
  `git worktree add "<raíz>/.trees/join-<destino>" <destino>` (cambia `/` por
  `-` en el nombre de la carpeta). No cambies la rama del checkout principal.

Anota el hash inicial del destino para el informe.

## 3. Unir una rama a la vez, en el orden dado

1. Revisa qué aporta: `git log <destino>..<rama>` y `git diff <destino>...<rama>`.
2. `git -C "<ruta destino>" merge --no-ff --no-commit <rama>`.
3. Si hay conflictos, lee ambos lados y los commits que los originaron, y
   conserva la intención de los dos. No resuelvas en bloque con `--ours` o
   `--theirs`. Si las dos intenciones son incompatibles, pregunta al usuario
   cuál prevalece.
4. Comprueba también los conflictos que Git no detecta: funciones, variables,
   ids o teclas duplicados, estado nuevo sin reiniciar en `init()`, y los
   valores acoplados que describe CLAUDE.md.
5. Verifica: sin marcadores de conflicto (`git diff --check`), `node --check`
   en los `.js` modificados si Node está disponible, y revisión del diff final.
6. Haz commit con este detalle:

   ```
   merge: unir <rama> en <destino>

   Cambios incorporados:
   - ...

   Conflictos resueltos:
   - <archivo>: qué chocaba y cómo se resolvió
   (o "Ninguno")
   ```

Si una rama no se puede unir, ejecuta `git merge --abort` en el destino,
conserva las uniones ya completadas y detente. No pases a la limpieza.

## 4. Limpiar

Solo cuando TODAS las ramas estén unidas. Para cada origen de la lista, y nada
más que los de la lista:

1. Confirma `git merge-base --is-ancestor <rama> <destino>`. Si falla, no
   elimines esa rama ni su worktree.
2. `git worktree remove "<ruta>"`, si tiene worktree. Nunca uses `--force`: si
   Git se niega, conserva el worktree y su rama, e informa.
3. `git -C "<ruta destino>" branch -d <rama>`. Se ejecuta desde el destino
   porque `-d` compara con la rama activa. Si se niega, no uses `-D`: informa.

Al final elimina, también sin `--force`, el worktree temporal `join-<destino>`
si lo creaste tú. La rama destino se conserva siempre.

No hagas push ni borres ramas remotas.

## 5. Informar

Responde en español con: ramas unidas y hash de cada commit, conflictos y cómo
se resolvieron, qué se eliminó y qué se conservó, qué se verificó y qué falta
probar en el navegador, y el hash inicial del destino por si quiere volver atrás.
