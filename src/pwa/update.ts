import { writable, type Readable } from 'svelte/store';

type Registreer = (o: { immediate?: boolean; onNeedRefresh?: () => void }) => (herlaad?: boolean) => Promise<void>;

/** Houdt bij of er een nieuwe versie klaarstaat; vernieuw() activeert ze en herlaadt de app. */
export function maakUpdates(registreer: Registreer) {
  const nieuw = writable(false);
  const update = registreer({ immediate: true, onNeedRefresh: () => nieuw.set(true) });
  return {
    nieuweVersie: { subscribe: nieuw.subscribe } as Readable<boolean>,
    vernieuw: () => update(true),
  };
}
