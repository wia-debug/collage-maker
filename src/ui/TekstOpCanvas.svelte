<script lang="ts">
  import Icon from './Icon.svelte';
  import type { Editor } from '../editor/store';
  import type { CanvasController } from '../editor/canvas';
  import type { TekstElement } from '../document/types';
  import { familie } from '../assets/fonts';
  import { FORMATEN } from '../document/formats';
  import { natuurlijkeBreedte } from '../editor/tekst-acties';

  // Rechtstreeks typen op het werkveld: één tekstveld dat altijd in de DOM staat en bij openen synchroon
  // over de tekst gelegd en gefocust wordt (anders opent het toetsenbord van de iPad niet).
  let { editor, controller, onKlaar }: { editor: Editor; controller: CanvasController | null; onKlaar: (id: string, tekst: string, begin: string) => void } = $props();
  let veld: HTMLTextAreaElement;
  let knop: HTMLButtonElement;
  let id: string | null = null;
  let begin = '';

  const element = (): TekstElement | null => {
    const el = id ? editor.get().collage.elementen.find((e) => e.id === id) : undefined;
    return el?.type === 'tekst' ? el : null;
  };

  function plaats(): void {
    const el = element();
    const m = id && controller ? controller.tekstMatrix(id) : null;
    if (!el || !m) return;
    const [a, b, c, d, e, f] = m.matrix;
    const s = veld.style;
    s.transform = `matrix(${a}, ${b}, ${c}, ${d}, ${e}, ${f})`;
    s.width = `${m.breedte}px`;
    s.height = `${m.hoogte}px`;
    s.padding = `${el.ballon ? el.grootte * 0.5 : 0}px`;
    s.fontFamily = familie(el.lettertype);
    s.fontSize = `${el.grootte}px`;
    s.fontWeight = el.vet ? '700' : '400';
    s.fontStyle = el.schuin ? 'italic' : 'normal';
    s.lineHeight = String(el.regelafstand);
    s.textAlign = el.uitlijning;
    s.color = el.kleur;
    // "Klaar" zweeft boven de tekst (of eronder als er boven geen plaats is), altijd binnen het werkveld.
    const hoeken = [[0, 0], [m.breedte, 0], [0, m.hoogte], [m.breedte, m.hoogte]].map(([x, y]) => ({ x: a * x + c * y + e, y: b * x + d * y + f }));
    const rechts = Math.max(...hoeken.map((p) => p.x)), boven = Math.min(...hoeken.map((p) => p.y)), onder = Math.max(...hoeken.map((p) => p.y));
    const vak = veld.parentElement!;
    const kb = knop.offsetWidth || 110, kh = knop.offsetHeight || 48;
    const y = boven - kh - 8 >= 0 ? boven - kh - 8 : Math.min(onder + 8, vak.clientHeight - kh);
    knop.style.left = `${Math.max(0, Math.min(rechts - kb, vak.clientWidth - kb))}px`;
    knop.style.top = `${Math.max(0, y)}px`;
  }

  export function openen(elId: string): void {
    if (id === elId) { veld.focus(); return; } // al open: niets opnieuw beginnen (anders gaat 'begin' verloren)
    if (id) klaar(); // een ander veld is nog open: eerst afronden, zodat die tekst bewaard blijft
    id = elId;
    const el = element();
    if (!el) { id = null; return; }
    begin = el.tekst;
    veld.value = el.tekst;
    controller?.bewerkTekst(elId);
    plaats();
    veld.style.visibility = 'visible';
    knop.style.visibility = 'visible';
    veld.focus();
    veld.select();
    veld.setSelectionRange(0, veld.value.length); // iPad negeert select() soms
  }

  function opInvoer(): void {
    const el = element();
    if (!el) return;
    const max = FORMATEN[editor.get().collage.formaat].breedte * 0.8;
    editor.voorbeeld(el.id, { tekst: veld.value, breedte: natuurlijkeBreedte({ ...el, tekst: veld.value }, max) });
    requestAnimationFrame(plaats);
  }

  export function klaar(): void {
    if (!id) return;
    const i = id;
    id = null;
    veld.style.visibility = 'hidden';
    knop.style.visibility = 'hidden';
    controller?.bewerkTekst(null);
    if (document.activeElement === veld) veld.blur();
    onKlaar(i, veld.value, begin);
  }

  // De tekst volgt verplaatsen/zoomen terwijl het veld open is.
  $effect(() => editor.state.subscribe(() => { if (id) requestAnimationFrame(plaats); }));
  // ... en het werkveld dat van grootte verandert (paneel open/dicht, draaien, toetsenbord). Een frame later, na de nieuwe schaal van het canvas.
  $effect(() => {
    const ro = new ResizeObserver(() => { if (id) requestAnimationFrame(plaats); });
    ro.observe(veld.parentElement!);
    return () => ro.disconnect();
  });
</script>

<textarea id="tekst-op-canvas" class="tekst-op-canvas" bind:this={veld} rows="1" spellcheck="false" aria-label="Tekst typen"
  oninput={opInvoer} onblur={klaar}
  onkeydown={(e) => { if (e.key === 'Escape') { e.preventDefault(); klaar(); } }}></textarea>
<button id="tekst-op-canvas-klaar" class="klaar hoofd" bind:this={knop} onpointerdown={(e) => e.preventDefault()} onclick={klaar}><Icon name="check" /> Klaar</button>

<style>
  .tekst-op-canvas {
    position: absolute; left: 0; top: 0; transform-origin: 0 0; z-index: 6; visibility: hidden;
    box-sizing: border-box; margin: 0; border: 0; outline: 2px dashed var(--hemel); border-radius: 8px;
    background: transparent; resize: none; overflow: hidden; white-space: pre-wrap; overflow-wrap: break-word;
    user-select: text; -webkit-user-select: text; caret-color: var(--koraal);
  }
  .klaar { position: absolute; z-index: 7; visibility: hidden; padding: 0 14px; white-space: nowrap; box-shadow: var(--schaduw); }
</style>
