import { registerSW } from 'virtual:pwa-register';
import { maakUpdates } from './update';

// Een nieuwe versie wordt niet vanzelf actief: het startscherm toont een knop "Vernieuwen" (nooit midden in een collage).
export const updates = maakUpdates(registerSW);
