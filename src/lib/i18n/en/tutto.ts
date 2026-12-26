// Tutto il dizionario inglese in un pezzo solo, che il telefono scarica soltanto se la lingua è l'inglese.
import { EN_ERRORI } from "./errori";
import { EN_MODULI } from "./moduli";
import { EN_SCUOLA } from "./scuola";
import { EN_SHELL } from "./shell";
import { EN_SUB } from "./sub";
import { EN_TESTI } from "./testi";
import { EN_VARI } from "./vari";

export const EN_TUTTO: Record<string, string> = {
  ...EN_ERRORI,
  ...EN_SHELL,
  ...EN_SCUOLA,
  ...EN_SUB,
  ...EN_MODULI,
  ...EN_TESTI,
  ...EN_VARI,
};
