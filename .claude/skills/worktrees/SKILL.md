---
name: worktrees
description: Crea un git worktree en .trees/<nombre> y ejecuta allí la tarea indicada con un agente en segundo plano. Con "join", une worktrees o ramas en una rama destino y los elimina.
argument-hint: "<especificaciones de la tarea> | join <ramas...> a <destino>"
disable-model-invocation: true
allowed-tools: Bash(git worktree list *) Bash(git worktree add *) Bash(git branch --list *) Bash(git status *)
---

Argumentos recibidos:

$ARGUMENTS

Si la primera palabra de los argumentos es `join`, lee
`${CLAUDE_SKILL_DIR}/join.md`, sigue solo esas instrucciones e ignora el resto
de este archivo. No crees un worktree de tarea.

En cualquier otro caso, los argumentos son la tarea a realizar. Sigue estos pasos:

1. Si la tarea está vacía, pide las especificaciones y detente, sin crear nada.
2. Extrae de la tarea un nombre descriptivo de 2 a 4 palabras en kebab-case,
   solo `a-z`, `0-9` y `-` (sin tildes ni ñ). Ej.: "agregar botón de
   reinicio" → `boton-reinicio`.
3. Obtén la raíz del checkout principal: primera entrada de
   `git worktree list --porcelain`. Si ya existe la rama o la carpeta
   `.trees/<nombre>`, usa el sufijo `-2`, `-3`… Nunca reutilices, borres ni
   fuerces un worktree existente.
4. Ejecuta `git worktree add "<raíz>/.trees/<nombre>" -b <nombre>` (parte del
   HEAD actual). Si falla, muestra el error y detente. Si hay cambios sin
   commit en el checkout actual, avisa de que no estarán en el worktree.
5. Lanza UN agente con la herramienta Agent (`general-purpose`, en segundo
   plano, sin `isolation`: el worktree ya existe). Su prompt debe incluir:
   - la tarea completa y literal, y la ruta absoluta del worktree y su rama;
   - leer y seguir el CLAUDE.md del worktree;
   - leer y editar solo dentro del worktree, con rutas absolutas, y usar
     `git -C "<ruta>"`; no tocar el checkout principal ni otros worktrees;
   - si necesita un servidor, usar un puerto libre y cerrar solo el suyo;
   - verificar lo posible, revisar el diff y hacer commit en su rama, sin
     push, merge ni PR, y sin borrar el worktree;
   - si queda bloqueado, no inventar: informar qué falta;
   - devolver: resumen, archivos cambiados, hash del commit y qué se
     verificó y qué no.
6. Responde de inmediato en español con nombre, ruta y rama. No esperes al
   agente ni hagas la tarea tú mismo: así se puede invocar otra vez.
7. Cuando el agente termine, resume su resultado e indica cómo revisarlo
   (`git diff <base>...<nombre>`), integrarlo y
   limpiarlo (`/worktrees join <nombre> a <destino>`). No lo hagas sin que
   el usuario lo pida.
