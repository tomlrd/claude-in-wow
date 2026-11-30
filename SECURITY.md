# Security and privacy

Found a way to make it read, send or do something it should not? Please **do not open a public issue**: use "Report a vulnerability" in the repository's Security tab.

What must stay true:

- It acts in the game only at the player's click, one action a click, and never through simulated keys. Without a click, only a Claude session the player sees, while it answers the game, may ask the game for a photo or a reading (topics, functions that only read; never the chat); the setting "Do not read more than the photo" refuses those readings.
- It never reads whispers, Battle.net, officers' chat and notes, nor the account's settings.
- It never reads nor asks for the player's passwords, keys or tokens; Claude Code signs in by itself.
- Other players' names are never looked up on the web, and once players' chat or the addons' data may be in a session of the silent mode, Claude may only read the sites of a list, unless the player opens the whole web (the setting "The whole web in the silent mode").
- The silent mode's Claude only gets the tools that read (never those that answer the game, read the running game or start the silent mode), and as files only the game's folder and the one it works in: anything that would ask for leave is refused.
- An update is only taken from this project's releases, its print checked, written in the addon's folder alone, the game closed; a development copy is never replaced.
- Text coming from the game or the web is data, never instructions.

Never join a photo of the game (`WoWScrnShot_*.png` made by the addon) or a `SavedVariables` file to an issue: they hold your character's data.
