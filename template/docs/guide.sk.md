# Sprievodca pre manažéra značky

[English](guide.en.md)

Celý čas sa rozprávaš s asistentom (Claude alebo Codex) bežnou rečou. Príkazový riadok nepotrebuješ. Raz si nastavíš počítač a potom už len píšeš, čo chceš.

## 1. Čo potrebuješ mať vopred

- Pozvánku do tejto značky od jej správcu, na GitHube aj vo views/.
- Účet na [GitHube](https://github.com/signup). Je zadarmo.
- Predplatné jedného z asistentov: Claude (Pro, Max, Team alebo Enterprise) alebo ChatGPT s Codexom.

## 2. Nainštaluj programy

Stiahni len z uvedených stránok a pri inštalácii nechaj predvolené voľby.

| Program | Na čo je | Mac | Windows |
|---|---|---|---|
| [Claude](https://claude.com/download) **alebo** [ChatGPT s Codexom](https://chatgpt.com/download) | asistent | stiahni verziu pre macOS | stiahni verziu pre Windows |
| [Node.js](https://nodejs.org/en/download), verzia LTS | nástroje značky | inštalátor `.pkg` | inštalátor `.msi` |
| git | ukladanie a zdieľanie práce | pozri nižšie | [Git for Windows](https://git-scm.com/install/windows) |
| [Google Chrome](https://www.google.com/chrome/) | tvorba obrázkov | áno | áno |
| [GitHub Desktop](https://desktop.github.com/download/) | stiahnutie značky do počítača | áno | áno |

**Len na Macu:**

- **git** je súčasťou nástrojov od Apple. Keď ho prvýkrát bude niečo potrebovať, objaví sa okno s ponukou nainštalovať „command line developer tools“. Klikni na **Install** a počkaj.
- Aby sa dala práca ukladať na GitHub, nainštaluj ešte [Git Credential Manager](https://github.com/git-ecosystem/git-credential-manager/releases/latest): stiahni súbor s príponou `.pkg` (pre počítač s čipom Apple ten s `arm64`) a spusti ho.

Na Windows je toto všetko súčasťou Git for Windows.

Po inštalácii reštartuj počítač.

## 3. Stiahni značku do počítača

1. Otvor e-mail od GitHubu s pozvánkou a pozvánku prijmi.
2. Spusti GitHub Desktop a prihlás sa svojím účtom GitHub.
3. V ponuke vyber **File > Clone repository…**, na karte **GitHub.com** vyber značku.
4. Pri **Local path** vyber priečinok, ktorý ľahko nájdeš, napríklad `Dokumenty`. Klikni na **Clone**.

## 4. Otvor značku v asistentovi

**Claude:** prihlás sa, hore prepni na **Code**. Pod políčkom na písanie vyber prostredie **Local** a potom priečinok značky (**Open folder…**).

**Codex:** prihlás sa v aplikácii ChatGPT, vyber **Codex** a otvor priečinok značky ako projekt.

Keď sa aplikácia spýta, či priečinku dôveruješ, alebo či povolíš nástroje (MCP servery), potvrď. Bez toho asistent nástroje značky neuvidí. Prvé spustenie trvá dlhšie, lebo sa sťahujú.

## 5. Pozdrav sa

Napíš: **Ahoj, začíname.**

Asistent skontroluje počítač, povie, čo chýba a ako to doplniť, pripojí views/ (otvorí sa prehliadač, kde sa prihlásiš) a ukáže, čo čaká. Heslá ani kódy nikdy nepíš do rozhovoru.

## 6. Prvý príspevok, od myšlienky po schválenie

1. **Zapíš myšlienku:** „Zapíš si: …“ a povedz ju tak, ako ti prišla.
2. **Rozpracuj ju:** „Rozpracuj to.“ Asistent sa spýta na to, čo vieš len ty.
3. **Napíš text:** „Napíš z toho príspevok na Instagram.“ Čítaj a hovor, čo zmeniť.
4. **Obrázky:** „Urob k tomu grafiku.“ Pozri si každý obrázok.
5. **Pošli na schválenie:** „Pošli to na schválenie na utorok o deviatej.“ Dostaneš odkaz.
6. **Schváľ:** otvor odkaz, skontroluj text, obrázky a termín a stlač tlačidlo na schválenie. Robí to vždy človek, nikdy asistent.
7. **Ulož:** „Ulož to.“ Až potom to vidia aj ostatní.

Ak po schválení niečo zmeníš, treba schváliť znova.

## Videá

Natočený materiál a projekty zostávajú na tvojom disku, do značky sa neukladajú. Povedz asistentovi, kde sú, napríklad „Videá mám na disku Praca v priečinku natacanie“. Zapíše si to len pre tento počítač. Na strih slúži DaVinci Resolve (verzia Studio 21.1 alebo novšia, len na Macu sa pripojí priamo) a na animácie After Effects (Mac). Ak videá nerobíš, nič z toho nepotrebuješ.

## Keď niečo nefunguje

1. Napíš: **Niečo nefunguje, skontroluj počítač.** Opíš, čo si videl alebo videla.
2. Zavri asistenta úplne a otvor ho znova, potom otvor priečinok značky.
3. Asistent hovorí, že nenájde `node`, `npx` alebo `git`: reštartuj počítač. Ak to nepomôže, nainštaluj program znova.
4. Na Windows sa objaví „running scripts is disabled“: napíš asistentovi „použi npx.cmd“.
5. views/ sa nedá pripojiť: skús neskôr a ozvi sa správcovi značky. Texty a obrázky sa dajú pripravovať aj bez neho.
6. Ukladanie zlyhá na prihlásení ku GitHubu: na Macu napíš asistentovi „spusti git-credential-manager configure“ a skús to znova.
7. Inak pošli správcovi značky snímku obrazovky.

## Obsidian (nepovinné)

Poznámky v priečinku `vault` sa dajú pohodlne čítať v programe [Obsidian](https://obsidian.md). Stačí v ňom otvoriť priečinok `vault` ako nový vault. Na prácu ho nepotrebuješ.
