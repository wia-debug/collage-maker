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
    // "Klaar" zweeft boven de rechterbovenhoek van de tekst.
    knop.style.left = `${a * m.breedte + e}px`;
    knop.style.top = `${b * m.breedte + f}px`;
  }

  export function openen(elId: string): void {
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
  }

  function opInvoer(): void {
    const el = element();
    if (!el) return;
    const max = FORMATEN[editor.get().collage.formaat].breedte * 0.8;
    editor.voorbeeld(el.id, { tekst: veld.value, breedte: natuurlijkeBreedte({ ...el, tekst: veld.value }, max) });
    requestAnimationFrame(plaats);
  }

  function klaar(): void {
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
  .klaar { position: absolute; z-index: 7; visibility: hidden; transform: translate(-100%, calc(-100% - 8px)); padding: 0 14px; white-space: nowrap; box-shadow: var(--schaduw); }
</style>
