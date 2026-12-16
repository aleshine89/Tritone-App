// Elabora la foto intera di «Ritocca una foto» fuori dallo schermo, e dice a che passo è.
import { lavora, type Valori } from "./ritocco";

const io = self as unknown as Worker;

io.onmessage = (e: MessageEvent<{ img: ImageData; valori: Valori }>) => {
  const { img, valori } = e.data;
  const fatta = lavora(img, valori, 0, undefined, (fatti, totale) => io.postMessage({ fatti, totale }));
  io.postMessage({ img: fatta }, [fatta.data.buffer]);
};
