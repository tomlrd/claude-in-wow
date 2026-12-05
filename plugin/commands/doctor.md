---
description: Checks everything claude-in-wow needs at once, and says what is wrong and how to fix it
---

Check claude-in-wow for the player: call the `doctor` tool, then tell them what it found, in their language (English by default), short.

- `ok` true and no `problems`: say in a line that everything is in place, with what answers the questions (the silent mode, or a session they see) and the addon's and plugin's versions.
- Each problem: what is wrong, in a line, then how to fix it, from its `fix`; the blocking ones first (no answer comes), then the warnings (some may not). Names as the game and Claude Code write them ("Who answers", tab Claude of the addon's settings).
- What the player does themselves stays theirs: never type their password or API key, nor run the commands that give or remove a key. Starting the silent mode or listening to the game are done here only if the player asks for it.
- The game's files are never changed while the game runs (`found.gameRunning`).

Nothing else to show: the rest of `found` only when the player asks for the details.
