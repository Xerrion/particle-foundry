# Hvor er vi nu?

**Status opdateret: 7. december 2026. Vi er i P1.**
Standardspillet bruger stadig TypeScript. GPU-demoen har endnu ingen dokumenteret
realtid eller 60 viste FPS. [Fortsæt arbejdet fra håndbogen](README.md).

| Niveau                 | Aktuelt spor                                                                                                        | Betydning                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| P1 · Fase              | Flyt det eksisterende spil til Rust/GPU                                                                             | Alle nuværende materialer, værktøjer og interaktioner skal med. Fasen er ikke færdig.     |
| M3 · Milepæl           | Opfølgning på den begrænsede GPU-scene                                                                              | Demoen har lokal GPU-evidens. Det samlede krav om realtid, billedrate og respons mangler. |
| E08 · Engineering-item | GPU-performance under [XER-64](https://linear.app/xerrion/issue/XER-64/run-the-experimental-gpu-scene-in-real-time) | XER-97 er merged. XER-96 fastlægger måleprotokollen til den kommende kvalifikation.       |

P betyder fase, M betyder milepæl, og E betyder engineering-item.
[Milestenene forklaret](PHASES.md) beskriver deres indhold.

## Seneste leveringer

[PR #35](https://github.com/Xerrion/particle-foundry/pull/35) blev merged 6. november.
XER-97 bruger 16 trykiterationer pr. browserbatch. Tre parrede målinger på RTX
viser 11,98 % kortere køretid som median mod otte iterationer. Simuleringsfelter
og accepteret fremdrift er identiske.
[Målinger og afgrænsning](validation/p1-m3-e08.md#coarse-pressure-completion-batching-on-24-october-2026).

1. Profilering i [PR #31](https://github.com/Xerrion/particle-foundry/pull/31) er merged den 15. oktober ved `3257888`. [XER-80](https://linear.app/xerrion/issue/XER-80/profile-pressure-convergence-and-gpu-completion-timing) er Done. Værktøjerne viser trykkonvergens, GPU-timing og browserspor. De dokumenterer ingen ny hastighedsforbedring. [Resultater og begrænsninger](validation/p1-m3-e08.md#pressure-convergence-and-completion-profiling-on-14-october-2026).
2. Brandrettelsen for træ og olie i [PR #32](https://github.com/Xerrion/particle-foundry/pull/32) er merged ved `a8d9cc2`. [XER-99](https://linear.app/xerrion/issue/XER-99/restore-playable-wood-and-oil-burning-in-the-current-sandbox) er Done. Rettelsen gælder TypeScript-spillet. Almindelig spilafprøvning mangler, og Rust/GPU-brand i E11 er stadig planlagt. [Metode og evidens](combustion.md#legacy-woodoil-tempo-checkpoint-on-14-october-2026).
3. RTX-baseline og krævede GPU-checks er dokumenteret i den mergede [PR #30](https://github.com/Xerrion/particle-foundry/pull/30). Vandpenslens sammenhængende streger er merged i [PR #28](https://github.com/Xerrion/particle-foundry/pull/28). [GPU-evidensen](validation/p1-m3-e08.md) ejer målinger og testopsætning.

Merged kode, lokale målinger og verificeret drift er forskellige leveringsstadier.
De nye browsermålinger kvalificerer hverken realtid, 60 viste FPS eller offentlig drift.

## Næste arbejde i GPU-sporet

[XER-96](https://linear.app/xerrion/issue/XER-96) fastlægger
[måleprotokollen](validation/p1-m3-e08-qualification.md) for viste billeder,
simuleringstid, penselrespons og fysisk kvalitet. [XER-98](https://linear.app/xerrion/issue/XER-98)
skal køre kvalifikationen. Previewet kræver i dag pause før penselinput.
Aktiv penselrespons skal kunne måles, mens simuleringen kører.

Slutmålet er hele det eksisterende spil med 60 viste FPS, simulering i realtid,
hurtig betjening, fysisk troværdig adfærd og spilbart brandtempo.
[Det fælles P1-krav](plans/fluid-gpu-redesign/plan.md#final-gameplay-target-clarified-on-13-october-2026)
ejer accepten. Den begrænsede demo kan ikke afslutte hele migrationen.

## Hvorfor siger planen M4/E09?

P1/M4/E09 er manifesternes næste migrationsitem. Det dækker varme, termodynamik
og faseskift. [XER-33](https://linear.app/xerrion/issue/XER-33/add-full-supported-thermodynamics-and-phase-closure)
er In Progress. En [afgrænset Rust-reference](thermodynamics.md) findes.
Hele opgaven er ikke færdig. M1/E04 om elektriske kredsløb mangler også.
Det valgte GPU-spor og planens rækkefølge kan være forskellige.

[Håndbogen](README.md) er startpunktet. [Fasemanifestet](data/development-phases.json)
og [engineering-manifestet](data/engine-migration-work.json) ejer planens rækkefølge.
[Dokumentationsguiden](documentation.md) beskriver, hvornår denne status skal opdateres.
