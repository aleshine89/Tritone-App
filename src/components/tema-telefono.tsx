import { useEffect } from "react";
import { seguiTelefono } from "@/lib/tema";

/** Con «Come il telefono» l'app passa da chiara a scura insieme al telefono, anche mentre è aperta. */
export function TemaTelefono() {
  useEffect(() => seguiTelefono(), []);
  return null;
}
