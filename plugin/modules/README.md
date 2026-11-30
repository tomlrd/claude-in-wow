# The modules, on Claude's side

Each file tells Claude, in the silent mode and when it listens to the game, about one thing the addon's window does with its answers. A file is named `NN-name.md` (`NN` sets the order) and its `key:` line names the addon module it depends on (`ns.Module` in the addon), or the name does: turned off there, Claude is told so. A file whose key is no addon module's is always on.

Edit a file and its next session follows it. To change them without touching the plugin, put files in a `modules` folder of the folder the silent mode works in (such as `Documents\claude-in-wow\modules`): one with the same name replaces the plugin's, any other is added. Short is better: it is read again at every answer.

`{{places}}` is replaced by the place names of the player's game, `{{addons}}` by the player's addons that hold data of their own, `{{game}}` by the game's folder, `{{title}}`, `{{about}}`, `{{search}}` and `{{wowhead}}` by the version played (`server/flavors.mjs`), `{{sites}}` by the `sites` line of `45-web.md`: the only ones Claude may read once players' chat or the addons' data may be in its session (unless the player opened the whole web: options.openWeb). A question's own data is added by `server/questions.mjs`.
