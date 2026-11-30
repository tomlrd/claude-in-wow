# Claude in WoW

[![tests](https://github.com/tomlrd/claude-in-wow/actions/workflows/test.yml/badge.svg)](https://github.com/tomlrd/claude-in-wow/actions/workflows/test.yml)
[![license](https://img.shields.io/badge/license-all%20rights%20reserved-555)](LICENSE)
[![WoW](https://img.shields.io/badge/WoW-Retail%20%C2%B7%20Classic%20%C2%B7%20Forever-148EFF)](#)
[![langues](https://img.shields.io/badge/langues-EN%20FR%20DE%20ES%20IT-brightgreen)](TRANSLATING.md)
[![Claude Code](https://img.shields.io/badge/works%20with-Claude%20Code-D97757?logo=claude&logoColor=white)](https://claude.com/claude-code)
[![Read in English](https://img.shields.io/badge/-Read%20in%20English-555)](README.md)
[![release](https://img.shields.io/github/v/release/tomlrd/claude-in-wow)](https://github.com/tomlrd/claude-in-wow/releases)
[![CurseForge](https://img.shields.io/curseforge/dt/1831581?logo=curseforge&label=CurseForge)](https://www.curseforge.com/wow/addons/claude-in-wow)

![Ce qu'il fait : liens, réponses, itinéraires, chat du groupe, sacs, ForeverAuras](docs/images/claude-in-wow.gif)

Posez à [Claude](https://claude.com) vos questions sur votre partie de World of Warcraft, **depuis le jeu** : votre personnage, vos quêtes, vos sacs, où aller et pourquoi. La réponse s'affiche dans une fenêtre du jeu, avec ses liens, ses boutons, ses marques sur vos sacs et ses itinéraires.

**L'addon : [sur CurseForge](https://www.curseforge.com/wow/addons/claude-in-wow)** (ou le zip de chaque [version](https://github.com/tomlrd/claude-in-wow/releases)).

**Non officiel.** Fonctionne avec Claude, d'Anthropic. Sans lien avec Anthropic ni Blizzard.

![Comment ça marche](docs/images/12-how.jpg)

Il y a deux parties, qui vont ensemble :

- **l'addon** (`addon/`), dans le jeu : la fenêtre, ce qui est lu du jeu, ce qui est affiché. Retail, les versions Classic et WoW Forever, en anglais, français, allemand, espagnol et italien ;
- **le plugin** (`plugin/`), sur votre ordinateur : un plugin de [Claude Code](https://claude.com/claude-code) qui reçoit vos questions, donne à Claude l'état de votre partie et met les réponses dans le jeu.

Il ne fait que proposer. Il ne joue jamais à votre place : un clic, une action, et rien de ce qui fait perdre quelque chose n'a de bouton.

## L'installer

1. Installez [Claude Code](https://claude.com/claude-code) et connectez-vous avec votre compte Claude (un forfait actif : Pro, Max...). Pas de forfait ? Une clé API à vous marche aussi, payée à l'usage : l'étape 4 dit comment.
2. Installez l'addon depuis [CurseForge](https://www.curseforge.com/wow/addons/claude-in-wow), ou mettez le zip d'une [version](https://github.com/tomlrd/claude-in-wow/releases) dans le dossier `Interface\AddOns` du jeu.
3. Dans Claude Code, tapez `/plugin marketplace add tomlrd/claude-in-wow`, puis `/plugin install wow-mcp@claude-in-wow`.
4. Tapez `/wow-mcp:setup` : tout est vérifié, [Node.js](https://nodejs.org) est proposé s'il manque, et les réponses sont lancées.
5. Quittez le jeu et relancez-le, une fois. Un clic sur l'étincelle de la mini-carte ouvre la fenêtre.

**Mises à jour.** Le mode silencieux cherche les nouvelles versions une fois par jour et l'addon vous prévient (réglages, Nouveautés) : il met le plugin à jour tout seul, ou à votre clic. Sans le mode silencieux, laissez Claude Code le faire : `/plugin`, onglet **Marketplaces**, `claude-in-wow`, activez sa mise à jour automatique (ou tapez `claude plugin update wow-mcp@claude-in-wow` dans un terminal). L'addon se met à jour par CurseForge.

Chaque réponse utilise votre propre forfait Claude, ou votre clé API (gardée chiffrée sur votre ordinateur, donnée à Claude Code seulement). Les réponses arrivent même sans fenêtre Claude ouverte : un programme caché attend vos questions (le mode silencieux). Ou parlez à une session Claude que vous voyez : vous choisissez, dans les réglages de l'addon. Il marche sous Windows ; sous macOS il devrait, dites-nous.

## Ce qui est lu, et où ça va

Lu dans le jeu : votre personnage, vos quêtes, vos sacs, les lieux et les gens autour, la liste de vos addons et leurs erreurs Lua, et ce dont une question a besoin. **Jamais** : les chuchotements, Battle.net, le canal et les notes des officiers, les réglages du compte. Votre question part au plugin dans une capture d'écran qui ne contient que ces données, que le plugin lit sur votre ordinateur, et supprime quand une autre la remplace ; Claude reçoit alors la question et ce qu'il lui faut. Tant qu'une session Claude que vous voyez répond au jeu, elle peut aussi prendre une telle photo, ou lire dans le jeu ce qu'il dit de plus (guilde, talents, réputations... jamais le chat), sans clic : le réglage « Ne pas lire plus que la photo » coupe ces lectures. En mode silencieux, Claude n'a que des outils qui lisent, comme fichiers seulement le dossier du jeu et celui où il travaille, et dès que le chat des joueurs ou les données de vos addons peuvent être dans sa session, seulement les sites web d'une liste (sauf si vous ouvrez tout le web, un réglage). En plus, seul le web est interrogé : les recherches de Claude, et les noms d'objets, de quêtes ou de créatures d'une réponse, cherchés pour en faire des liens (jamais ceux des joueurs). Vous pouvez désactiver les deux. Une fois par jour, le plugin lit aussi la dernière version de ce projet sur GitHub, pour les mises à jour.

Comment les deux parties se parlent : [docs/protocol.md](docs/protocol.md) (en anglais).

## Participer

Bugs, idées, traductions et code sont les bienvenus : [CONTRIBUTING.md](CONTRIBUTING.md), [TRANSLATING.md](TRANSLATING.md) (en anglais).

## Licence

[Tous droits réservés](LICENSE) (en anglais). Le lire, le forker sur GitHub, le modifier pour proposer vos changements, l'utiliser pour vous : oui. Le publier ailleurs (CurseForge, Wago ou tout autre site) ou le vendre : pas sans autorisation. Les bibliothèques (`addon/Libs`) et les polices (`addon/Media/Fonts`) ont leurs propres licences.
