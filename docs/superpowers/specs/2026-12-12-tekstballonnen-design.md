# Tekstballonnen met staart en rechtstreeks typen — ontwerp

Vult de hoofdspec aan (`2026-10-08-kids-collage-design.md`, §6 "Tekst"). Waar deze spec iets anders zegt, geldt deze spec. Alle bestaande regels blijven: geen emoji, alleen symbolen, Nederlandse tekst, knoppen van minstens 48 px, werkt met vinger en muis.

## 1. Doel

- Een kind maakt een echte tekstballon: een praat-, denk- of roepballon met een staart.
- Het kind typt de tekst rechtstreeks in de ballon.
- Het kind sleept de staart naar de persoon die praat, en maakt hem langer of korter.

Succes:

- Een kind tikt op "Praatballon" en er staat een ballon met staart op de collage.
- Het kind dubbeltikt op de ballon en typt; de tekst verschijnt meteen in de ballon.
- Het kind sleept het bolletje aan de punt van de staart naar een foto. De staart volgt.
- Ongedaan maken zet de staart terug.

## 2. Datamodel

`TekstElement` krijgt twee optionele velden. Oude collages blijven geldig.

- `ballonVorm?: 'praat' | 'denk' | 'roep'`.
  - Afwezig, met `ballon` (een kleur) aanwezig: het huidige afgeronde vlak zonder staart ("vlak").
  - Aanwezig: een ballon van die vorm.
- `staart?: { dx: number; dy: number }`.
  - De punt van de staart, ten opzichte van het midden van het tekstvak, in elementeenheden (dus vóór schaal en rotatie).
  - Afwezig: geen staart.
  - Alleen gebruikt als `ballon` en `ballonVorm` er zijn.
- Validatie:
  - `ballonVorm` moet, als hij er is, een van de drie waarden zijn.
  - `staart` moet, als hij er is, een object met twee eindige getallen zijn.
  - Anders: `CollageFout('ongeldig')`.
- `ballon` blijft de vulkleur.

## 3. Tekenen

Een ballon is één vorm achter de tekst, met de vulkleur `ballon` en een donkere rand (`#2D2A32`, dikte grootte × 0,06, minstens 3). De tekst heeft binnen de ballon een marge van grootte × 0,5 (zoals nu bij "vlak").

- **Praatballon:** een afgerond vlak met een spitse staart naar de punt.
  - De voet van de staart staat op de rand van het vlak, aan de kant die het dichtst bij de punt ligt.
  - De voet is min(breedte, hoogte) × 0,3 breed.
  - Vlak en staart vormen één pad, zonder naad.
- **Denkballon:** een wolk, een afgerond vlak met bolletjes langs de rand. Als staart drie cirkels die kleiner worden van de wolk naar de punt.
- **Roepballon:** een gekarteld vlak (stervormige punten rond het vlak) met een spitse, gekartelde staart naar de punt.
- De staart mag buiten het tekstvak vallen. Het selectiekader past zich aan.
- Een staartpunt binnen het vlak tekent geen staart.

## 4. Staart verplaatsen

- Is precies één tekst met ballonvorm en staart gekozen (en niet vastgezet), dan staat aan de punt van de staart een rond handvat. Het tikvlak is minstens 48 px; het zichtbare bolletje is wit met een blauwe rand, zoals de hoekjes van het selectiekader.
- Slepen aan het handvat verplaatst de punt; de staart wordt langer of korter en draait rond de ballon. Je ziet het live.
- Bij loslaten: één stap voor ongedaan maken.
- Het handvat volgt verplaatsen, schalen, draaien en spiegelen van de ballon.
- Bij tekenen, bij meerdere gekozen elementen of bij een vastgezette ballon is er geen handvat.

## 5. Rechtstreeks typen

- Dubbeltikken op een tekst (met of zonder ballon, geen WordArt) opent een tekstveld precies over de tekst:
  - zelfde positie, breedte, draaiing en schaal;
  - zelfde lettertype, grootte, kleur, uitlijning en regelafstand;
  - in een ballon dezelfde marge.
- De tekst op het canvas wordt zolang verborgen; de ballon blijft zichtbaar. Typen werkt de collage live bij: de ballon groeit mee.
- Klaar: tik naast het veld, druk op Esc, of tik op de knop "Klaar" die boven het veld zweeft.
  - De wijziging is één stap voor ongedaan maken.
  - Lege tekst wist het element, zoals nu.
- Het toetsenbord van de iPad opent meteen, omdat de focus binnen de tik gebeurt.
- Bij WordArt (gebogen tekst) opent dubbeltikken de bestaande balk bovenaan.
- De knop "Tekst wijzigen" in het paneel opent voortaan ook het veld op het werkveld (WordArt: de balk).
- Dubbeltikken opent ook het tekstpaneel, zoals bij andere elementen. In portretstand gaat de lade niet open, zodat ze het veld niet bedekt.

## 6. Knoppen in het tekstpaneel

- Bovenaan naast "Nieuwe tekst": **Praatballon**, **Denkballon**, **Roepballon**.
  - Elk zet een nieuwe ballon midden op de collage: witte vulling, tekst "Hallo!", staart linksonder, en meteen het veld om te typen.
- Bij een gekozen tekst onder "Ballon": de vorm kiezen (Geen, Vlak, Praat, Denk, Roep) en de kleur.
  - Een vorm met staart kiezen zonder staart zet een standaardstaart (linksonder).
  - Geen kleur kiezen haalt de ballon weg.

## 7. Testen

- **Unit:**
  - validatie: oude tekst zonder de nieuwe velden blijft geldig; foute waarden zijn ongeldig;
  - tekenen: elke vorm geeft een ballon; de staart verschijnt alleen buiten het vlak; de denkballon heeft drie bolletjes;
  - staarthandvat: verschijnt alleen bij één gekozen ballon met staart; slepen geeft één stap voor ongedaan maken; het handvat volgt de ballon.
- **e2e (iPad en Chromebook):**
  - Praatballon toevoegen, dubbeltikken, typen: de tekst staat in de ballon.
  - Het handvat slepen: de staart staat op de nieuwe plaats, en ongedaan maken zet hem terug.
  - Denk- en roepballon toevoegen.
  - Een oude collage met "vlak" blijft er hetzelfde uitzien.

## 8. Buiten scope

- Meerdere staarten op één ballon.
- Gebogen staarten.
- Rechtstreeks typen in WordArt.
