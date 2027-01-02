-- Registro attrezzatura, reparto «Pinne» (2/1/2027).
-- Prima di oggi la categoria «Pinne» non c'era: le pinne caricate da Excel sono entrate come «Altro»,
-- con «Categoria: Pinne» scritto nelle note. Qui tornano pinne: cambia la categoria, si toglie quella
-- nota (non serve più) e si aggiorna il nome del pezzo (categoria · marca · matricola).
-- Un pezzo si riconosce da categoria + matricola: insieme si spostano tutti gli interventi dello stesso
-- pezzo, anche quelli aggiunti a mano dopo (che la nota non ce l'hanno), così il pezzo non si sdoppia.
-- Non si cancella nessuna riga e non cambia nessun altro dato. Rifarla non cambia niente.
update submissions s
set payload = jsonb_set(
      jsonb_set(s.payload, '{categoria}', '"Pinne"'::jsonb),
      '{note}',
      to_jsonb(
        regexp_replace(
          regexp_replace(coalesce(s.payload->>'note', ''), '(^| · )categoria:\s*pinn[ae]\s*(?= · |$)', '', 'i'),
          '^ · ', ''
        )
      )
    ),
    subject_name = regexp_replace(s.subject_name, '^Altro( · |$)', 'Pinne\1')
where s.form_key = 'registro-attrezzatura'
  and s.payload->>'categoria' = 'Altro'
  and (
    coalesce(s.payload->>'note', '') ~* '(^| · )categoria:\s*pinn[ae]\s*( · |$)'
    or exists (
      select 1
      from submissions v
      where v.form_key = 'registro-attrezzatura'
        and v.club_id is not distinct from s.club_id
        and v.payload->>'categoria' = 'Altro'
        and coalesce(v.payload->>'note', '') ~* '(^| · )categoria:\s*pinn[ae]\s*( · |$)'
        and upper(regexp_replace(coalesce(v.payload->>'matricola', ''), '[\s./-]+', '', 'g')) <> ''
        and upper(regexp_replace(coalesce(v.payload->>'matricola', ''), '[\s./-]+', '', 'g'))
          = upper(regexp_replace(coalesce(s.payload->>'matricola', ''), '[\s./-]+', '', 'g'))
    )
  );
