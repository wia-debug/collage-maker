# Tekstballonnen met staart en rechtstreeks typen — uitvoeringsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Praat-, denk- en roepballonnen met een versleepbare staart, en tekst rechtstreeks op het werkveld typen.

**Architecture:** Twee optionele velden op `TekstElement` (`ballonVorm`, `staart`). De vorm van de ballon komt uit een pure module `src/elements/ballon.ts` (geometrie + tekenen met de "eerst rand, dan vulling"-truc, zodat lichaam en staart één naadloze vorm zijn). Het canvas toont een staarthandvat in de UI-laag. Een altijd aanwezig, onzichtbaar tekstveld (`TekstOpCanvas.svelte`) wordt bij dubbeltikken synchroon over de tekst gelegd met de absolute Konva-transformatie als CSS-matrix (zodat het iPad-toetsenbord opent).

**Tech Stack:** Svelte 5, TypeScript 6, Konva, Vitest 4 (browser), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-12-tekstballonnen-design.md`

## Global Constraints

- Geen emoji; Nederlandse UI; tikvlakken minstens 48 px.
- `ballonVorm?: 'praat' | 'denk' | 'roep'`; `staart?: { dx: number; dy: number }` relatief aan het midden van het tekstvak, in elementeenheden.
- Oude collages (zonder de nieuwe velden) zien er hetzelfde uit.
- Elke wijziging (staart slepen, typen) is één stap voor ongedaan maken.
- Rand `#2D2A32`, dikte max(3, grootte × 0,06); tekstmarge in ballon grootte × 0,5; staartvoet min(breedte, hoogte) × 0,3.
- Commits: Conventional Commits, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Staartpunt binnen de ballon gesleept:** geen staart, geen rare vorm. Test: Task 1.
2. **Ballon geschaald, gedraaid of gespiegeld en dan de staart slepen:** het handvat zit op de punt en de staart volgt de vinger. Test: Task 2.
3. **Alle tekst wissen tijdens rechtstreeks typen:** element verdwijnt, één stap ongedaan zet het terug. Test: Task 3.
4. **Typen in WordArt:** opent de balk bovenaan, niet het veld op het canvas. Test: Task 3.
5. **Oude collage met "vlak"-ballon:** zelfde rechthoek zonder staart. Test: Task 1.

---

### Task 1: Datamodel, validatie en tekenen van de ballon

**Files:** `src/document/types.ts`, `src/document/validatie.ts` (+test), create `src/elements/ballon.ts` (+`ballon.test.ts`), `src/elements/tekst.ts`, `src/elements/render.test.ts`

**Produces:**
- `type BallonVorm = 'praat' | 'denk' | 'roep'`; `TekstElement.ballonVorm?: BallonVorm`; `TekstElement.staart?: { dx: number; dy: number }`.
- `src/elements/ballon.ts`:
  - `staartVoet(b: number, h: number, punt: {x,y}): { a: {x,y}; c: {x,y} } | null` — voetpunten op de rand van het vak (0,0)-(b,h) aan de kant waar de lijn midden→punt de rand snijdt; breedte min(b,h)×0,3, binnen de rand geklemd; `null` als de punt binnen het vak ligt.
  - `staartBollen(b, h, punt, grootte): { x; y; r }[]` — drie cirkels van de rand naar de punt (op 30 %, 62 %, 90 % van rand→punt), stralen grootte × 0,45 / 0,32 / 0,22.
  - `tekenBallonPad(c, vorm, b, h, punt | null, grootte)` — voegt de subpaden van lichaam en staart toe aan een pad (`moveTo/lineTo/arc/arcTo/closePath`).
  - `ballonNode(el: TekstElement, b: number, h: number): Konva.Shape` — naam `ballon`; sceneFunc: pad tekenen, `stroke` met lineWidth 2 × rand, daarna `fill` (zo verdwijnen de binnenlijnen); hitFunc: zelfde pad, `fillShape`.
- `renderTekst`: met `ballon` en `ballonVorm` → `ballonNode` achter de tekst; met alleen `ballon` → het bestaande afgeronde vlak.

**Tests:** validatie (oud geldig, `ballonVorm: 'x'` ongeldig, `staart: {dx:'a'}` ongeldig); `staartVoet` (punt onder → voet op onderrand; punt binnen → null); `staartBollen` → 3 cirkels, dalend; render: praat → node `.ballon` aanwezig; vlak → geen `.ballon`, wel Rect.

- [ ] RED → implement → GREEN (`npx vitest run src/document src/elements`) → commit `feat(text): speech, thought and shout bubbles with a tail`

### Task 2: Staarthandvat op het canvas

**Files:** `src/editor/canvas.ts`, `src/editor/canvas.test.ts`

**Produces:**
- Een `Konva.Group` `staart-handvat` in de UI-laag (onzichtbare cirkel straal 24 schermpx als tikvlak + zichtbare cirkel straal 10 schermpx, wit met blauwe rand), draggable, alleen zichtbaar als precies één gekozen, niet-vastgezette tekst met `ballon`, `ballonVorm` en `staart`, in selectiegereedschap.
- Positie: `group.getAbsoluteTransform().point({ x: offsetX + dx, y: offsetY + dy })`.
- `dragmove`: lokale punt = omgekeerde absolute transformatie van de handvatpositie; `editor.voorbeeld(id, { staart: { dx, dy } })`. `dragend`: `editor.update(id, { staart })` (één stap).
- Tijdens slepen wordt het handvat niet door `sync` verplaatst.

**Tests:** handvat zichtbaar bij één praatballon, onzichtbaar bij vlak/meerdere/vastgezet; slepen (handvat positie zetten + `dragmove` + `dragend`) → `staart` gewijzigd, `undo` zet terug; na schalen ×2 van de groep staat het handvat op de geschaalde punt.

- [ ] RED → implement → GREEN (`npx vitest run src/editor`) → commit `feat(canvas): drag the tail of a speech bubble`

### Task 3: Rechtstreeks typen en ballonknoppen

**Files:** create `src/ui/TekstOpCanvas.svelte`; modify `src/editor/canvas.ts` (`tekstMatrix(id)`, `bewerkTekst(id | null)`), `src/ui/EditorScherm.svelte`, `src/ui/TekstPaneel.svelte`, `src/tour/tour.ts`; e2e `e2e/tekstballon.spec.ts`

**Produces:**
- `CanvasController.tekstMatrix(id): { matrix: number[]; breedte: number; hoogte: number } | null` (absolute transformatie van de tekstgroep, `getMatrix()`).
- `CanvasController.bewerkTekst(id | null)`: verbergt de `Text`-node van dat element (ook na her-tekenen in `sync`) en toont hem weer bij `null`.
- `TekstOpCanvas.svelte` (altijd in de DOM in het werkveld, onzichtbaar tot `openen`): `openen(id)` zet synchroon waarde, stijl (lettertype, grootte, kleur, uitlijning, regelafstand, marge, breedte, `transform: matrix(...)`), focust en selecteert alles; `oninput` → `editor.voorbeeld(id, { tekst, breedte: natuurlijkeBreedte })`; volgt matrixwijzigingen; einde bij `blur`/Esc/knop "Klaar" (`#tekst-op-canvas-klaar`) → `tekstKlaar(editor, id, waarde)` + `bewerkTekst(null)`. Id van het veld: `#tekst-op-canvas`.
- `onDubbeltik` in EditorScherm: tekst zonder WordArt → `tekstOpCanvas.openen(id)` (portret: geen lade; liggend: paneel tekst); WordArt → bestaande balk; andere elementen → zoals nu. "Tekst wijzigen" gebruikt dezelfde logica.
- TekstPaneel: knoppen `#ballon-nieuw-praat`, `#ballon-nieuw-denk`, `#ballon-nieuw-roep` (prop `onNieuweBallon(vorm)`), en onder "Ballon" vormknoppen `#ballon-geen`, `#ballon-vlak`, `#ballon-praat`, `#ballon-denk`, `#ballon-roep` + kleurpalet.
- `standaardStaart(el)` in `src/editor/tekst-acties.ts`: `{ dx: -breedte × 0,25, dy: hoogte/2 + grootte × 1,6 }` met hoogte ≈ grootte × (regelafstand + 1).
- Tour `tekst`: stap `#ballon-nieuw-praat` ("Tekstballon", "Maak een ballon. Sleep het bolletje om de staart te verplaatsen.").

**e2e:** praatballon toevoegen → veld zichtbaar → typen "Hoi" → Enter-loos klaar via knop → element tekst "Hoi", `ballonVorm` praat; handvat slepen → `staart` veranderd, ongedaan → terug; dubbeltik op tekst opent veld; alles wissen → element weg; WordArt dubbeltik → balk bovenaan (`#tekst-veld` zichtbaar).

- [ ] RED → implement → GREEN (`npm run check`, `npx vitest run`, `npx playwright test e2e/tekstballon.spec.ts e2e/tekst.spec.ts`) → full e2e → commit `feat(text): type directly on the canvas and add bubble buttons`
