# How the addon and the plugin talk

An addon reads no file and reaches no network while the game runs. Everything below works around that with what the game allows.

## From the game to the plugin: a photo

`addon/Modules/Photo.lua` draws the data over the screen for an instant, in squares, and takes a screenshot; `plugin/server/photo.mjs` reads it back from the PNG in the `Screenshots` folder. It is JSON, deflated when the player has not turned that off:

| Key | What |
|---|---|
| `version`, `game`, `key`, `savedAt` | the addon's version, the game's, the character, when (unix seconds) |
| `character`, `errors`, `warbandBank` | the game state, as the saved data holds it |
| `question` | `{ id, kind, text, at, tab, read, signal, slot, got, model, effort, newSession, options }`, when a question was asked |
| `spare` | places set apart for what is said outside the game (below) |
| `ask` | `{ signal, from }`: the signal set apart for the plugin to ask for a photo; filled, the game takes one (out of combat) |
| `reads` | `[{ id, read, refused }]`: what the plugin asked to read (below), read in the game |

`question.options`: how to answer (`language`, `renew`, `remember`, `slots`...), `off`: the modules turned off, `blocks`: the newer blocks this addon knows, `by`: who answers (`silent` or `session`).

## From the plugin to the game: a sound and an addon

- **A signal**: `Inbox\NNN.wav` are empty when the game starts. The plugin fills one; played, an empty one is over at once, a filled one is still playing a moment later. `Inbox\aNNN.wav` says the same way that a question was received; filled with a longer sound (still playing after a second and a half), that its photo came but could not be read (the photo's header carries the question's signal for it). The addon then sends the question again, once, with a new signal and slot and more room on the screen (wider margins, shorter rows further apart, the header saying so). They are listened to every second, while something is due and the whole time a session the player sees answers.
- **A slot**: each `claude-in-wow_SNNN` is an addon loaded on demand, of one Lua file. The plugin writes the answer there, the addon loads it. Each is read once until the next `/reload`.

Without them (the sound off, no slot left) the answer is in the clipboard, for the player to paste.

## Updates

A photo whose question is of kind `test` (the Help tab's button) is received and answered at once by whichever answers (the silent mode, or `listen.mjs` for a session the player sees, which goes on waiting), without Claude: the answer is the mark alone and `test`, and the window writes what it says.

A photo whose question is of kind `update` (`update: { check, from }`) asks the plugin, not Claude, to look for one or to update. The answer, in the question's slot, and what is out, in the addon `claude-in-wow_News` read at each login or reload, are the same text: `[claude-in-wow update]`, then `name=value` lines (`addon`, `plugin`, `pluginNow`, `waits`, `addonState`, `pluginState`, `checked`, `notes.<language>`). What is out is read from `release.json`, in the releases that `tools/package.mjs` prepares.

## An answer

```
[claude-in-wow réponse <at> session= n= s= m= e= c= t= r= d= p= u= l= v=]

<Markdown>
```

`at` is the question's; then the session, the question's number in it, seconds, model, its effort, thousands of tokens held, tokens taken and those from the cache, their detail, the plan's windows, the cost in micro-dollars, the language, the plugin's version. An unknown mark is ignored.

What the player said in a session of Claude, not in the game, comes as `[claude-in-wow dit <at>]`, their words, then the same mark and the answer. The addon sets five places apart for it (`spare: { at, list: [{ signal, slot }] }`, in each photo and in the saved data); the plugin takes them in order, each once.

A reading Claude asks for (`read_game`) goes in one of those places too: `[claude-in-wow lis <id>]`, then a `topics` line with their names and one call of a function that only reads a line. The game reads it at once, or refuses it under the setting "Do not read more than the photo" (module `ask`), and sends it back in the next photo's `reads`.

## Blocks in an answer

In a code block of their own, starting with `[claude-in-wow] <kind>`: `questions`, `buttons`, `marks`, `string <name>`, `route <name>`, `why`, `sources`. What each holds is in `plugin/modules`, where Claude is told; the addon reads them in `addon/Modules`. A new kind goes in `options.blocks` (addon) and `NEWER` (`plugin/server/questions.mjs`), so that an older addon is never sent it.
