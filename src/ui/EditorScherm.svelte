<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import { speel } from '../feedback/geluid';
  import { magAnimeren } from '../feedback/animatie';
  import type { Collage, Element, FotoElement, Uitsnede } from '../document/types';
  import Icon from './Icon.svelte';
  import BijsnijDialoog from './BijsnijDialoog.svelte';
  import ExportDialoog from './ExportDialoog.svelte';
  import DeelDialoog from './DeelDialoog.svelte';
  import CameraDialoog from './CameraDialoog.svelte';
  import VoortgangDialoog from './VoortgangDialoog.svelte';
  import { ACHTERGRONDTEKST, AchtergrondFout, verwijderAchtergrond } from '../import/achtergrond';
  import type { Instellingen } from '../storage/instellingen';
  import { maakVorm } from '../document/create';
  import { createEditor } from '../editor/store';
  import { CanvasController } from '../editor/canvas';
  import { toetsNaarActie } from '../editor/toetsen';
  import { AssetStore } from '../assets/store';
  import type { Paneel } from './types';
  import BovenBalk from './BovenBalk.svelte';
  import GereedschapBalk from './GereedschapBalk.svelte';
  import ContextBalk from './ContextBalk.svelte';
  import KeuzeBalk from './KeuzeBalk.svelte';
  import { schuifKeuze } from '../editor/keuze';
  import Dialoog from './Dialoog.svelte';
  import VormPaneel from './VormPaneel.svelte';
  import StickerPaneel from './StickerPaneel.svelte';
  import FotoPaneel from './FotoPaneel.svelte';
  import TekstPaneel from './TekstPaneel.svelte';
  import TekstInvoer from './TekstInvoer.svelte';
  import TekstOpCanvas from './TekstOpCanvas.svelte';
  import TekenPaneel from './TekenPaneel.svelte';
  import AchtergrondPaneel from './AchtergrondPaneel.svelte';
  import { natuurlijkeBreedte, standaardStaart, tekstKlaar } from '../editor/tekst-acties';
  import { maakTekst } from '../document/create';
  import type { BallonVorm } from '../document/types';
  import { laadLettertypes } from '../assets/fonts';
  import { FORMATEN } from '../document/formats';
  import { voegFotoToe } from '../editor/foto-acties';
  import { afbeeldingenUit, FOUTTEKST, ImportFout } from '../import/afbeelding';
  import { toon } from './toast';
  import { startTour } from '../tour/tour';
  import { db } from '../storage/db';
  import { bewaarCollage } from '../storage/collages';
  import { bewaarEigenSticker, snijTransparantBij, snijUit, StickerFout } from '../storage/eigen-stickers';
  import { dekUitsnede } from '../editor/uitsnede';
  import { isVolFout, startAutosave } from '../storage/autosave';
  import { maakVoorbeeld } from '../export/voorbeeld';
  import { startHerinnering } from '../storage/herinnering';
  import type { Toestel } from '../storage/instellingen';

  let { collage, opdracht = null, startPakket = null, toestel, inst, vooraf, profielId = null, profielNaam = null, onTerug }: { collage: Collage; opdracht?: string | null; startPakket?: string | null; toestel: Toestel; inst: Instellingen; vooraf?: AssetStore; profielId?: string | null; profielNaam?: string | null; onTerug: () => void } = $props();

  const editor = createEditor(untrack(() => collage));
  const assets = untrack(() => vooraf) ?? new AssetStore();
  const editorState = editor.state;
  let laatsteBestand: Collage = untrack(() => collage);
  let foutGemeld = false;
  const autosave = startAutosave({
    state: editor.state,
    bewaar: async (c) => { await bewaarCollage(db, c, assets); foutGemeld = false; },
    onFout: (e) => {
      if (foutGemeld) return;
      foutGemeld = true;
      toon(isVolFout(e) ? 'Je toestel is vol. Wis een paar oude collages.' : 'Bewaren lukte niet. Bewaar je collage als foto.', 'warning');
    },
  });
  const gewijzigdSindsBestand = () => editor.get().collage !== laatsteBestand;

  let sluiten = false;
  let nietBewaard = $state(false);
  async function afsluiten() {
    if (sluiten) return;
    sluiten = true;
    try {
      await autosave.flush();
      if (autosave.laatsteMislukt()) { nietBewaard = true; return; }
      if (autosave.heeftBewaard()) {
        try {
          const c = editor.get().collage;
          await bewaarCollage(db, c, assets, await maakVoorbeeld(c, assets, 320));
        } catch { /* een voorbeeld is niet nodig om verder te kunnen */ }
      }
      onTerug();
    } finally {
      sluiten = false;
    }
  }

  function openBewaren() { selectieVoorExport = [...editor.get().selectedIds]; editor.select(null); toonExport = true; }

  function terug() {
    if (toestel === 'chromebook' && gewijzigdSindsBestand()) { vraagTerug = true; return; }
    void afsluiten();
  }
  let canvasEl: HTMLDivElement;
  let controller = $state.raw<CanvasController | null>(null);
  let paneel = $state<Paneel | null>(untrack(() => startPakket) ? 'stickers' : null);
  let toonOpdracht = $state(true);
  let vraagTerug = $state(false);
  let toonExport = $state(false);
  let toonDeel = $state(false);
  let selectieVoorExport: string[] = [];

  const geselecteerd = $derived($editorState.collage.elementen.find((e) => e.id === $editorState.selectedId) ?? null);
  const keuze = $derived($editorState.selectedIds.map((id) => $editorState.collage.elementen.find((e) => e.id === id)).filter((e): e is Element => !!e));
  let meerKiezen = $state(false);
  let vorigeLengte = 0;
  function zetMeer(v: boolean) { meerKiezen = v; controller?.zetMeerKiezen(v); }
  $effect(() => {
    const n = $editorState.selectedIds.length;
    untrack(() => {
      if (n > 1) paneel = null;
      // "Meer kiezen" gaat vanzelf uit als de keuze leeg wordt.
      if (vorigeLengte > 0 && n === 0 && meerKiezen) zetMeer(false);
      vorigeLengte = n;
    });
  });
  const PANEEL_VOOR: Record<Element['type'], Paneel | null> = { foto: 'foto', tekst: 'tekst', sticker: 'stickers', vorm: 'vormen', tekening: null };

  // Alleen een ándere keuze opent een paneel, niet elke wijziging van de collage.
  // In portretstand nooit: daar ligt het paneel als lade over het werkveld; dubbeltikken of de knoppen openen het.
  const gekozenId = $derived($editorState.selectedId);
  $effect(() => {
    const id = gekozenId;
    untrack(() => {
      if (matchMedia('(orientation: portrait)').matches) return;
      const el = editor.get().collage.elementen.find((e) => e.id === id);
      const p = el ? PANEEL_VOOR[el.type] : null;
      if (p) paneel = p;
    });
  });

  $effect(() => {
    if (paneel !== 'tekenen') untrack(() => controller)?.setGereedschap('selecteer');
  });

  let stopToe: () => void = () => {};
  let stopWeg: () => void = () => {};
  onMount(async () => {
    await Promise.all([assets.preload(editor.get().collage), laadLettertypes()]);
    controller = new CanvasController(canvasEl, editor, assets, {
      onVakTik: (id) => kiesFoto(id),
      // Dubbeltikken op een element opent zijn paneel weer (de lade kan dicht zijn).
      onDubbeltik: (id) => {
        const el = editor.get().collage.elementen.find((e) => e.id === id);
        const portret = matchMedia('(orientation: portrait)').matches;
        if (el?.type === 'tekst') {
          if (el.vergrendeld) return;
          // In portret blijft de lade dicht, zodat ze het tekstveld niet bedekt.
          if (!portret) paneel = 'tekst';
          wijzigTekst(id);
          return;
        }
        const p = el ? PANEEL_VOOR[el.type] : null;
        if (p) paneel = p;
      },
    });
    stopToe = editor.opToevoegen((el) => { speel('plop'); if (magAnimeren()) requestAnimationFrame(() => controller?.springOp(el.id)); });
    stopWeg = editor.opWissen(() => speel('zoef'));
    if (import.meta.env.MODE === 'e2e') (window as any).__collage = { editor, assets, controller, maakVorm };
  });
  function voorUitladen(e: BeforeUnloadEvent) {
    if (toestel !== 'chromebook' || !gewijzigdSindsBestand()) return;
    e.preventDefault();
    e.returnValue = '';
  }
  function opVerbergen() { if (document.visibilityState === 'hidden') void autosave.flush(); }
  function opPagehide() { void autosave.flush(); }
  onMount(() => {
    window.addEventListener('beforeunload', voorUitladen);
    document.addEventListener('visibilitychange', opVerbergen);
    window.addEventListener('pagehide', opPagehide);
    const stopHerinnering = toestel === 'chromebook'
      ? startHerinnering({ interval: 10 * 60_000, moet: gewijzigdSindsBestand, toon: () => toon('Vergeet niet je collage als bestand te bewaren.', 'info') })
      : () => {};
    return () => {
      stopHerinnering();
      window.removeEventListener('beforeunload', voorUitladen);
      document.removeEventListener('visibilitychange', opVerbergen);
      window.removeEventListener('pagehide', opPagehide);
    };
  });
  onDestroy(() => { stopToe(); stopWeg(); controller?.destroy(); void autosave.stop(); });

  let naamInvoer: { openen(tekst: string, id: string | null): void };
  function naamKlaar(t: string) {
    const n = t.trim().slice(0, 40);
    if (n && n !== editor.get().collage.naam) editor.rename(n);
  }

  let tekstInvoer: { openen(tekst: string, id: string | null): void };

  let tekstOpCanvas: { openen(id: string): void; klaar(): void };

  // Gewone tekst typ je rechtstreeks op het werkveld; WordArt (gebogen tekst) via de balk bovenaan.
  function wijzigTekst(id: string) {
    const el = editor.get().collage.elementen.find((e) => e.id === id);
    if (el?.type !== 'tekst') return;
    if (el.wordart) tekstInvoer.openen(el.tekst, id);
    else tekstOpCanvas.openen(id);
  }

  function tekstOpCanvasKlaar(id: string, tekst: string, begin: string) {
    if (tekst.replace(/\s+$/, '') === begin) { editor.annuleerVoorbeeld(); return; }
    tekstKlaar(editor, id, tekst);
  }

  // Moet synchroon vanuit de tik lopen, zodat het toetsenbord van de iPad meteen opent.
  function nieuweBallon(vorm: BallonVorm) {
    const f = FORMATEN[editor.get().collage.formaat];
    const basis = { ...maakTekst({ x: f.breedte / 2, y: f.hoogte / 2, tekst: 'Hallo!', grootte: 60 }), ballon: '#FFFFFF', ballonVorm: vorm };
    const el = { ...basis, breedte: natuurlijkeBreedte(basis, f.breedte * 0.8) };
    editor.add({ ...el, staart: standaardStaart(el) });
    tekstOpCanvas.openen(el.id);
  }

  let toonCamera = $state(false);
  let cameraVak: string | undefined;
  let cameraInput: HTMLInputElement;
  function openCamera(vakId?: string) { cameraVak = vakId; toonCamera = true; }

  let bijsnijden = $state<{ id: string; bron: HTMLImageElement; start: Uitsnede | null } | null>(null);
  let achtergrondBezig = $state<{ deel: number | null; download: boolean } | null>(null);
  const modaalOpen = $derived(!!bijsnijden || toonExport || toonDeel || toonCamera || vraagTerug || !!achtergrondBezig);

  async function maakSticker(id: string) {
    const f = editor.get().collage.elementen.find((e) => e.id === id);
    const blob = f?.type === 'foto' && f.assetId ? assets.blob(f.assetId) : undefined;
    if (!blob) return;
    try {
      const bijgesneden = f?.type === 'foto' && f.uitsnede ? await snijUit(blob, f.uitsnede) : blob;
      await bewaarEigenSticker(db, profielId, await snijTransparantBij(bijgesneden));
      toon('Bewaard in Mijn stickers', 'check-circle');
    } catch (e) {
      toon(e instanceof StickerFout ? 'Je hebt al veel stickers. Wis er eerst een paar.' : 'Bewaren lukte niet. Probeer het nog eens.', 'warning');
    }
  }

  async function achtergrondWeg(id: string) {
    const f = editor.get().collage.elementen.find((e) => e.id === id);
    if (f?.type !== 'foto' || !f.assetId || achtergrondBezig) return;
    const bron = assets.blob(f.assetId);
    if (!bron) return;
    achtergrondBezig = { deel: null, download: false };
    try {
      const uit = await verwijderAchtergrond(bron, (d) => { achtergrondBezig = { deel: d < 1 ? d : null, download: d < 1 }; });
      // Het resultaat heeft normaal dezelfde maat als de bron: de uitsnede blijft dan geldig.
      const [a, b] = await Promise.all([createImageBitmap(bron), createImageBitmap(uit)]);
      const zelfdeMaat = a.width === b.width && a.height === b.height;
      const [bw, bh] = [b.width, b.height];
      a.close(); b.close();
      const nieuw = await assets.addBlob(uit);
      const el = editor.get().collage.elementen.find((e) => e.id === id);
      if (el?.type !== 'foto') return;
      const uitsnede = zelfdeMaat ? el.uitsnede : dekUitsnede(bw, bh, el.breedte, el.hoogte);
      editor.update(id, { assetId: nieuw, uitsnede, masker: 'rechthoek', uitknipsel: true });
    } catch (e) {
      toon(e instanceof AchtergrondFout ? ACHTERGRONDTEKST[e.code] : ACHTERGRONDTEKST.mislukt, 'warning');
    } finally {
      achtergrondBezig = null;
    }
  }

  function openBijsnijden(id: string) {
    const f = editor.get().collage.elementen.find((e) => e.id === id) as FotoElement | undefined;
    const bron = f?.assetId ? assets.image(f.assetId) : undefined;
    if (f && bron) bijsnijden = { id, bron, start: f.uitsnede };
  }

  function klaarBijsnijden(u: Uitsnede) {
    if (!bijsnijden) return;
    const f = editor.get().collage.elementen.find((e) => e.id === bijsnijden!.id) as FotoElement;
    editor.update(f.id, { uitsnede: u, hoogte: Math.round((f.breedte * u.hoogte) / u.breedte) });
    bijsnijden = null;
  }

  function sluitExport() {
    toonExport = false;
    const ids = selectieVoorExport;
    selectieVoorExport = [];
    const bestaat = new Set(editor.get().collage.elementen.map((e) => e.id));
    if (ids.some((id) => bestaat.has(id))) editor.selectMany(ids.filter((id) => bestaat.has(id)));
  }

  let fotoInput: HTMLInputElement;
  let fotoVak: string | undefined;

  function meldFout(e: unknown) {
    toon(e instanceof ImportFout ? FOUTTEKST[e.code] : 'Er ging iets mis. Probeer het nog eens.', 'warning');
  }

  function kiesFoto(vakId?: string) {
    fotoVak = vakId;
    fotoInput.value = '';
    fotoInput.click();
  }

  async function voegFotosToe(blobs: Blob[], positie?: { x: number; y: number }, vakId?: string) {
    const f = FORMATEN[editor.get().collage.formaat];
    const basis = positie ?? { x: f.breedte / 2, y: f.hoogte / 2 };
    for (const [i, b] of blobs.entries()) {
      try {
        await voegFotoToe(editor, assets, b, { positie: { x: basis.x + i * 40, y: basis.y + i * 40 }, vakId: i === 0 ? vakId : undefined });
      } catch (e) { meldFout(e); }
    }
  }

  // Portret: de lade ligt over het werkveld en klapt dicht zodra je het werkveld aanraakt.
  // Kies je zo een ander element, dan opent het selectie-effect daarna zijn eigen paneel weer. Tekenen houdt de lade open.
  function opWerkveldNeer(e: PointerEvent) {
    // Op een aanraakscherm geeft het canvas geen focuswissel: rond rechtstreeks typen zelf af bij een tik ernaast.
    if (!(e.target as HTMLElement | null)?.closest?.('#tekst-op-canvas, #tekst-op-canvas-klaar')) tekstOpCanvas?.klaar();
    if (!paneel || paneel === 'tekenen') return;
    if ((e.target as HTMLElement | null)?.closest?.('.context-balk')) return;
    if (!matchMedia('(orientation: portrait)').matches) return;
    paneel = null;
  }

  async function opDrop(e: DragEvent) {
    e.preventDefault();
    if (modaalOpen) return;
    if (!e.dataTransfer) return;
    const opCanvas = (e.target as HTMLElement | null)?.closest?.('#canvas-vlak');
    const positie = opCanvas ? controller?.naarCanvas(e.clientX, e.clientY) : undefined;
    try { await voegFotosToe(await afbeeldingenUit(e.dataTransfer), positie); } catch (err) { meldFout(err); }
  }

  async function opPlak(e: ClipboardEvent) {
    if (modaalOpen) return;
    if ((e.target as HTMLElement | null)?.closest?.('input, textarea, [contenteditable]')) return;
    const cd = e.clipboardData;
    if (!cd || !(cd.files.length || cd.types.includes('text/uri-list'))) return;
    e.preventDefault();
    try { await voegFotosToe(await afbeeldingenUit(cd)); } catch (err) { meldFout(err); }
  }

  function opToets(e: KeyboardEvent) {
    if (modaalOpen) return;
    if ((e.target as HTMLElement).closest('input, textarea, [contenteditable]')) return;
    const actie = toetsNaarActie(e);
    if (!actie) return;
    if (keuze.length > 1 && (actie.soort === 'wissen' || actie.soort === 'kopie' || actie.soort === 'schuif')) {
      if (actie.soort === 'wissen') editor.removeMany(keuze.filter((x) => !x.vergrendeld).map((x) => x.id));
      else if (actie.soort === 'kopie') editor.duplicateMany(keuze.map((x) => x.id));
      else editor.updateMany(schuifKeuze(keuze, actie.dx, actie.dy));
      e.preventDefault();
      return;
    }
    const el = geselecteerd;
    switch (actie.soort) {
      case 'ongedaan': editor.undo(); break;
      case 'opnieuw': editor.redo(); break;
      case 'deselecteer': editor.select(null); break;
      case 'wissen': if (!el || el.vergrendeld) return; editor.remove(el.id); break;
      case 'kopie': if (!el || el.vergrendeld) return; editor.duplicate(el.id); break;
      case 'schuif': if (!el || el.vergrendeld) return; editor.update(el.id, { x: el.x + actie.dx, y: el.y + actie.dy }); break;
    }
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={opToets} onpaste={opPlak} ondragover={(e) => e.preventDefault()} ondrop={opDrop} />

<div class="editor">
  <div class="vak-boven">
    <BovenBalk
      naam={$editorState.collage.naam}
      kanOngedaan={$editorState.canUndo}
      kanOpnieuw={$editorState.canRedo}
      onTerug={terug}
      onNaam={() => naamInvoer.openen(editor.get().collage.naam, null)}
      onOngedaan={() => editor.undo()}
      onOpnieuw={() => editor.redo()}
      onHelp={() => startTour(paneel ?? 'editor')}
      onBewaar={openBewaren}
      meer={meerKiezen}
      onMeer={() => zetMeer(!meerKiezen)}
      onDeel={() => { editor.select(null); if (controller) toonDeel = true; }}
    />
  </div>
  {#if opdracht && toonOpdracht}
    <div class="vak-opdracht" id="opdracht">
      <Icon name="trophy" size={28} />
      <p>{opdracht}</p>
      <button id="opdracht-sluit" aria-label="Opdracht verbergen" onclick={() => (toonOpdracht = false)}><Icon name="x" /></button>
    </div>
  {/if}
  <div class="vak-tools"><GereedschapBalk actief={paneel} onKies={(p) => { if (p === 'achtergrond') editor.select(null); paneel = paneel === p ? null : p; }} /></div>
  <div class="vak-canvas" id="canvas-vlak" role="application" aria-label="Collage" onpointerdowncapture={opWerkveldNeer}>
    <div class="canvas" bind:this={canvasEl}></div>
    <TekstOpCanvas bind:this={tekstOpCanvas} {editor} {controller} onKlaar={tekstOpCanvasKlaar} />
    {#if keuze.length > 1}<KeuzeBalk {editor} {keuze} alle={$editorState.collage.elementen} />{:else if geselecteerd}<ContextBalk {editor} el={geselecteerd} onTekst={() => wijzigTekst(geselecteerd!.id)} onBijsnijden={() => openBijsnijden(geselecteerd!.id)} onAchtergrondWeg={() => void achtergrondWeg(geselecteerd!.id)} onMaakSticker={() => void maakSticker(geselecteerd!.id)} />{/if}
  </div>
  {#if paneel}
    <aside class="vak-paneel" id="paneel-{paneel}">
      {#if paneel === 'vormen'}<VormPaneel {editor} el={geselecteerd} />{/if}
      {#if paneel === 'stickers'}<StickerPaneel {editor} {assets} el={geselecteerd} {startPakket} {profielId} />{/if}
      {#if paneel === 'foto'}<FotoPaneel {editor} {assets} el={geselecteerd} onKiesFoto={kiesFoto} onCamera={openCamera} onBijsnijden={openBijsnijden} onAchtergrondWeg={(id) => void achtergrondWeg(id)} onMaakSticker={(id) => void maakSticker(id)} />{/if}
      {#if paneel === 'tekst'}<TekstPaneel {editor} el={geselecteerd} onNieuw={() => tekstInvoer.openen('', null)} onWijzig={wijzigTekst} onNieuweBallon={nieuweBallon} />{/if}
      {#if paneel === 'tekenen'}<TekenPaneel {controller} />{/if}
      {#if paneel === 'achtergrond'}<AchtergrondPaneel {editor} {assets} achtergrond={$editorState.collage.achtergrond} />{/if}
      <!-- panelen -->
    </aside>
  {/if}
  <input id="foto-input" class="visueel-verborgen" type="file" accept="image/*" multiple bind:this={fotoInput}
    onchange={() => voegFotosToe([...(fotoInput.files ?? [])], undefined, fotoVak)} />
  <input id="camera-input" class="visueel-verborgen" type="file" accept="image/*" capture="environment" bind:this={cameraInput}
    onchange={() => voegFotosToe([...(cameraInput.files ?? [])], undefined, cameraVak)} />
</div>

{#if toonCamera}
  <CameraDialoog
    onFoto={(b) => { toonCamera = false; void voegFotosToe([b], undefined, cameraVak); }}
    onKiesBestand={() => { toonCamera = false; cameraInput.value = ''; cameraInput.click(); }}
    onSluit={() => (toonCamera = false)}
  />
{/if}

{#if achtergrondBezig}<VoortgangDialoog titel={achtergrondBezig.download ? 'Even het hulpmiddel ophalen...' : 'Bezig...'} deel={achtergrondBezig.deel} />{/if}

{#if vraagTerug}
  <Dialoog
    titel="Stoppen met deze collage?"
    tekst="Op deze Chromebook wordt alles gewist bij het uitloggen. Bewaar je collage als bestand als je later verder wil werken."
    knoppen={[
      { label: 'Bewaar als bestand', hoofd: true, actie: () => { vraagTerug = false; openBewaren(); } },
      { label: 'Verder werken', actie: () => (vraagTerug = false) },
      { label: 'Stoppen', gevaar: true, actie: () => { vraagTerug = false; void afsluiten(); } },
    ]}
  />
{/if}

{#if nietBewaard}
  <Dialoog
    titel="Je collage is niet bewaard"
    tekst="Bewaar je collage als foto of als bestand, anders ben je je laatste werk kwijt."
    knoppen={[
      { label: 'Bewaren', hoofd: true, actie: () => { nietBewaard = false; openBewaren(); } },
      { label: 'Verder werken', actie: () => (nietBewaard = false) },
      { label: 'Toch stoppen', gevaar: true, actie: () => { nietBewaard = false; onTerug(); } },
    ]}
  />
{/if}

{#if toonExport && controller}
  <ExportDialoog {controller} metBestand={toestel !== 'ipad'} collage={$editorState.collage} {assets} onBestandBewaard={() => (laatsteBestand = editor.get().collage)} onSluit={sluitExport} />
{/if}

{#if toonDeel && controller}
  <DeelDialoog {controller} collage={$editorState.collage} {assets} {inst} {profielNaam} onSluit={() => (toonDeel = false)} />
{/if}

{#if bijsnijden}
  <BijsnijDialoog bron={bijsnijden.bron} start={bijsnijden.start} onKlaar={klaarBijsnijden} onAnnuleer={() => (bijsnijden = null)} />
{/if}

<TekstInvoer bind:this={tekstInvoer} onKlaar={(t, id) => tekstKlaar(editor, id, t)} />
<TekstInvoer bind:this={naamInvoer} prefix="naam" placeholder="Naam van je collage" onKlaar={(t) => naamKlaar(t)} />

<style>
  .editor {
    display: grid; height: 100dvh;
    grid-template-columns: auto 1fr auto;
    grid-template-rows: auto auto 1fr;
    grid-template-areas: 'boven boven boven' 'opdracht opdracht opdracht' 'tools canvas paneel';
  }
  .vak-boven { grid-area: boven; z-index: 2; }
  .vak-opdracht { grid-area: opdracht; display: flex; align-items: center; gap: 12px; padding: 6px 12px 6px 16px; background: var(--zon); font-weight: 700; }
  .vak-opdracht p { flex: 1; margin: 0; font-size: 1.1rem; }
  .vak-opdracht button { background: transparent; }
  .vak-tools { grid-area: tools; display: flex; }
  .vak-canvas { grid-area: canvas; position: relative; background: var(--werkvlak); overflow: hidden; touch-action: none; min-height: 0; min-width: 0; }
  .canvas { position: absolute; inset: 0; }
  .vak-paneel { grid-area: paneel; width: 340px; overflow-y: auto; background: var(--paneel); padding: 16px; box-sizing: border-box; box-shadow: -2px 0 12px rgba(45, 42, 50, 0.06); }
  @media (orientation: portrait) {
    .editor {
      grid-template-columns: 1fr;
      grid-template-rows: auto auto 1fr auto;
      grid-template-areas: 'boven' 'opdracht' 'canvas' 'tools';
    }
    /* Schuiflade over het werkveld: het werkveld houdt zijn grootte, de collage verspringt niet. */
    .vak-paneel { grid-area: canvas; align-self: end; z-index: 4; width: auto; max-height: 34dvh; padding: 10px 12px 12px; border-radius: 20px 20px 0 0; box-shadow: 0 -6px 20px rgba(45, 42, 50, 0.18); }

    /* Compacte lade: kleine koppen, geen uitlegzinnen, hoofdknoppen naast elkaar, keuzelijsten scrollen opzij.
       Elk tikvlak blijft minstens 48 px (var(--knop)). */
    .vak-paneel :global(h2) { font-size: 1rem; margin: 0 0 6px; }
    .vak-paneel :global(h3) { font-size: 0.8rem; margin: 8px 0 4px; color: #6b6470; }
    .vak-paneel :global(.tip) { display: none; }
    .vak-paneel :global(.breed) { display: inline-flex; width: auto; margin: 0 6px 6px 0; padding: 0 14px; font-size: 0.9rem; }
    .vak-paneel :global(:is(.raster, .filters, .stickers, .tegels, .fonts, .wordart, .palet, .tabs, .rij, .pakketten)) {
      display: flex; flex-wrap: nowrap; overflow-x: auto; gap: 6px; margin-bottom: 6px; padding-bottom: 4px;
      -webkit-overflow-scrolling: touch; scrollbar-width: thin;
    }
    .vak-paneel :global(:is(.raster, .filters, .stickers, .tegels, .fonts, .wordart, .tabs, .rij, .pakketten) > *) {
      flex: 0 0 auto; min-width: 56px; min-height: 48px; font-size: 0.72rem; padding: 4px 8px;
    }
    .vak-paneel :global(.raster > button) { min-height: 56px; }
    .vak-paneel :global(.filters img) { width: 44px; height: 44px; }
    .vak-paneel :global(:is(.stickers, .tegels) > *) { width: 56px; height: 56px; padding: 6px; }
    .vak-paneel :global(.wordart > button) { width: 96px; }
    .vak-paneel :global(.palet .kleur) { flex: 0 0 auto; width: 48px; height: 48px; min-width: 48px; min-height: 48px; }
    .vak-paneel :global(.schuif) { margin-bottom: 6px; }
  }
</style>
