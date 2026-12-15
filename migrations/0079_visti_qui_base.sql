-- Base di «Visti qui» (sua richiesta del 14/12/2026): specie segnalate entro 2 km da ogni punto,
-- da GBIF.org con licenza CC0 o CC BY (esclusi eBird, Pl@ntNet, gli uccelli e le segnalazioni con posizione incerta oltre 2 km),
-- tenute solo se sono nel catalogo Scubadex. In più i nudibranchi del Conero da Nudi Pixel (CC BY), su tutti i punti del Conero.
-- Dati scaricati il 2026-12-15. Il punto si trova per nome e regione: se nel frattempo è stato rinominato, viene saltato.

insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Caprella scaura', 1), ('Mimachlamys varia', 1), ('Lithophaga lithophaga', 1), ('Polititapes aureus', 1), ('Tricolia pullus', 1), ('Gregariella petagnae', 1), ('Diodora graeca', 1), ('Muricopsis cristata', 1), ('Irus irus', 1), ('Arca noae', 1), ('Hiatella arctica', 1), ('Talochlamys multistriata', 1), ('Ensis ensis', 1), ('Ocenebra edwardsii', 1), ('Acanthocardia tuberculata', 1), ('Coralliophila meyendorffii', 1), ('Galeomma turtoni', 1), ('Sepia officinalis', 1), ('Conus ventricosus', 1), ('Columbella rustica', 1), ('Mytilus galloprovincialis', 1), ('Rocellaria dubia', 1), ('Clanculus cruciatus', 1), ('Alvania cimex', 1), ('Acanthochitona fascicularis', 1), ('Chama gryphoides', 1), ('Barnea candida', 1), ('Steromphala varia', 1), ('Venerupis corrugata', 1), ('Jujubinus exasperatus', 1), ('Pisania striata', 1), ('Pholas dactylus', 1), ('Diodora gibberula', 1), ('Ocenebra erinaceus', 1), ('Rhyssoplax olivacea', 1), ('Anomia ephippium', 1), ('Flexopecten glaber', 1), ('Haliotis tuberculata', 1), ('Petricola lithophaga', 1), ('Tritia incrassata', 1), ('Striarca lactea', 1), ('Hexaplex trunculus', 1), ('Ostrea edulis', 1), ('Phorcus mutabilis', 1), ('Patella caerulea', 1), ('Lepidochitona caprearum', 1), ('Steromphala divaricata', 1), ('Loripes orbiculatus', 1), ('Melarhaphe neritoides', 1), ('Phorcus turbinatus', 1)) as v(s, r)
where p.nome = 'Ripari di Giobbe' and p.regione = 'abruzzo'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Caprella scaura', 1), ('Mimachlamys varia', 1), ('Lithophaga lithophaga', 1), ('Polititapes aureus', 1), ('Tricolia pullus', 1), ('Gregariella petagnae', 1), ('Diodora graeca', 1), ('Muricopsis cristata', 1), ('Irus irus', 1), ('Arca noae', 1), ('Hiatella arctica', 1), ('Talochlamys multistriata', 1), ('Ensis ensis', 1), ('Ocenebra edwardsii', 1), ('Acanthocardia tuberculata', 1), ('Coralliophila meyendorffii', 1), ('Galeomma turtoni', 1), ('Sepia officinalis', 1), ('Conus ventricosus', 1), ('Columbella rustica', 1), ('Mytilus galloprovincialis', 1), ('Rocellaria dubia', 1), ('Clanculus cruciatus', 1), ('Alvania cimex', 1), ('Acanthochitona fascicularis', 1), ('Chama gryphoides', 1), ('Barnea candida', 1), ('Steromphala varia', 1), ('Venerupis corrugata', 1), ('Jujubinus exasperatus', 1), ('Pisania striata', 1), ('Pholas dactylus', 1), ('Diodora gibberula', 1), ('Ocenebra erinaceus', 1), ('Rhyssoplax olivacea', 1), ('Anomia ephippium', 1), ('Flexopecten glaber', 1), ('Haliotis tuberculata', 1), ('Petricola lithophaga', 1), ('Tritia incrassata', 1), ('Striarca lactea', 1), ('Hexaplex trunculus', 1), ('Ostrea edulis', 1), ('Phorcus mutabilis', 1), ('Patella caerulea', 1), ('Lepidochitona caprearum', 1), ('Steromphala divaricata', 1), ('Loripes orbiculatus', 1), ('Melarhaphe neritoides', 1), ('Phorcus turbinatus', 1)) as v(s, r)
where p.nome = 'Punta Acquabella' and p.regione = 'abruzzo'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 1), ('Mnemiopsis leidyi', 1), ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Vaporetto di Fossacesia' and p.regione = 'abruzzo'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 1), ('Mnemiopsis leidyi', 1), ('Pelagia noctiluca', 1), ('Rhizostoma pulmo', 4)) as v(s, r)
where p.nome = 'Secca delle Salpe' and p.regione = 'abruzzo'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Caprella scaura', 1), ('Rhizostoma pulmo', 1), ('Patella caerulea', 1), ('Melarhaphe neritoides', 1), ('Phorcus turbinatus', 1), ('Varicorbula gibba', 1), ('Glycera tridactyla', 1), ('Serratina serrata', 1), ('Sternaspis scutata', 1), ('Nucula nucleus', 1)) as v(s, r)
where p.nome = 'Relitto Elios' and p.regione = 'abruzzo'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Caprella scaura', 1), ('Mimachlamys varia', 1), ('Lithophaga lithophaga', 1), ('Polititapes aureus', 1), ('Tricolia pullus', 1), ('Gregariella petagnae', 1), ('Diodora graeca', 1), ('Muricopsis cristata', 1), ('Irus irus', 1), ('Arca noae', 1), ('Hiatella arctica', 1), ('Talochlamys multistriata', 1), ('Ensis ensis', 1), ('Ocenebra edwardsii', 1), ('Acanthocardia tuberculata', 1), ('Coralliophila meyendorffii', 1), ('Galeomma turtoni', 1), ('Sepia officinalis', 1), ('Conus ventricosus', 1), ('Columbella rustica', 1), ('Mytilus galloprovincialis', 1), ('Rocellaria dubia', 1), ('Clanculus cruciatus', 1), ('Alvania cimex', 1), ('Acanthochitona fascicularis', 1), ('Chama gryphoides', 1), ('Barnea candida', 1), ('Steromphala varia', 1), ('Venerupis corrugata', 1), ('Jujubinus exasperatus', 1), ('Pisania striata', 1), ('Pholas dactylus', 1), ('Diodora gibberula', 1), ('Ocenebra erinaceus', 1), ('Rhyssoplax olivacea', 1), ('Anomia ephippium', 1), ('Flexopecten glaber', 1), ('Haliotis tuberculata', 1), ('Petricola lithophaga', 1), ('Tritia incrassata', 1), ('Striarca lactea', 1), ('Hexaplex trunculus', 1), ('Ostrea edulis', 1), ('Phorcus mutabilis', 1), ('Patella caerulea', 1), ('Lepidochitona caprearum', 1), ('Steromphala divaricata', 1), ('Loripes orbiculatus', 1), ('Melarhaphe neritoides', 1), ('Phorcus turbinatus', 1)) as v(s, r)
where p.nome = 'Cigliate di San Vito' and p.regione = 'abruzzo'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sepia officinalis', 2), ('Turritellinella tricarinata', 1), ('Acanthocardia tuberculata', 1), ('Mactra corallina', 1), ('Parablennius sanguinolentus', 1), ('Diplodus sargus', 2), ('Diplodus vulgaris', 1), ('Parablennius incognitus', 2), ('Clibanarius erythropus', 1), ('Microlipophrys dalmatinus', 1), ('Anemonia viridis', 1), ('Symphodus melops', 4)) as v(s, r)
where p.nome = 'Punta Aderci' and p.regione = 'abruzzo'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus transversus', 1), ('Elysia timida', 1), ('Calcinus tubularis', 1), ('Cotylorhiza tuberculata', 9), ('Pelagia noctiluca', 1), ('Velella velella', 1), ('Mnemiopsis leidyi', 1)) as v(s, r)
where p.nome = 'Grotta dello Stereo' and p.regione = 'basilicata'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 9), ('Pelagia noctiluca', 1), ('Velella velella', 1), ('Mnemiopsis leidyi', 1), ('Kellia suborbicularis', 1), ('Episcomitra cornicula', 1), ('Luria lurida', 1), ('Hiatella arctica', 1), ('Tenagodus obtusus', 1)) as v(s, r)
where p.nome = 'Scoglio del Frate' and p.regione = 'basilicata'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus transversus', 1), ('Dactylopterus volitans', 1), ('Elysia timida', 1), ('Calcinus tubularis', 1), ('Cotylorhiza tuberculata', 9), ('Pelagia noctiluca', 1), ('Velella velella', 1), ('Mnemiopsis leidyi', 1)) as v(s, r)
where p.nome = 'Scogliera del Porto di Maratea' and p.regione = 'basilicata'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pinctada radiata', 1), ('Alvania cimex', 1), ('Patella rustica', 1), ('Irus irus', 1), ('Chama gryphoides', 1), ('Lima lima', 1), ('Antalis inaequicostata', 1), ('Tricolia speciosa', 1), ('Steromphala umbilicaris', 1), ('Retusa truncatula', 1), ('Rissoa membranacea', 1), ('Mimachlamys varia', 1), ('Phorcus richardi', 1), ('Gari costulata', 1), ('Alvania lineata', 1), ('Steromphala racketti', 1), ('Gyroscala commutata', 1), ('Pinna nobilis', 1), ('Vermetus triquetrus', 1), ('Talochlamys multistriata', 1), ('Clanculus jussieui', 1), ('Polititapes lucens', 1), ('Tricolia tenuis', 1), ('Haminoea hydatis', 1), ('Tectura virginea', 1), ('Melarhaphe neritoides', 1), ('Rhyssoplax olivacea', 1), ('Tritia incrassata', 1), ('Patella caerulea', 1), ('Striarca lactea', 1), ('Ctena decussata', 1), ('Fissurella nubecula', 1), ('Clanculus cruciatus', 1), ('Ocinebrina aciculata', 1), ('Hexaplex trunculus', 1), ('Barleeia unifasciata', 1), ('Alvania discors', 1), ('Pseudofusus rostratus', 1), ('Gibbula philberti', 1), ('Mitrella scripta', 1), ('Aptyxis syracusana', 1), ('Tritia lima', 1), ('Patella ulyssiponensis', 1), ('Pisania striata', 1), ('Steromphala varia', 1), ('Steromphala rarilineata', 1), ('Episcomitra cornicula', 1), ('Anomia ephippium', 1), ('Petricola lithophaga', 1), ('Tricolia pullus', 1), ('Arca noae', 1), ('Aplus dorbignyi', 1), ('Ocenebra edwardsii', 1), ('Tritia grana', 1), ('Rissoa guerinii', 1), ('Gibberula miliaria', 1), ('Smaragdia viridis', 1), ('Muricopsis cristata', 1), ('Bittium reticulatum', 1), ('Gibbula ardens', 1), ('Rissoa ventricosa', 1), ('Tarantinaea lignaria', 1), ('Pseudochama gryphina', 1), ('Steromphala divaricata', 1), ('Coralliophila meyendorffii', 1), ('Rissoa splendida', 1), ('Ocenebra erinaceus', 1), ('Haliotis tuberculata', 1), ('Lepidopleurus cajetanus', 1), ('Columbella rustica', 1), ('Volvulella acuminata', 1), ('Epitonium clathrus', 1), ('Gregariella petagnae', 1), ('Diodora gibberula', 1), ('Donacilla cornea', 1)) as v(s, r)
where p.nome = 'Molare di Sant''Irene' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Homalopoma sanguineum', 1), ('Phorcus richardi', 1), ('Irus irus', 1), ('Anomia ephippium', 1), ('Arca noae', 1), ('Steromphala umbilicaris', 1), ('Stramonita haemastoma', 1), ('Steromphala varia', 1), ('Mitrella scripta', 1), ('Conus ventricosus', 1), ('Ocenebra edwardsii', 1), ('Columbella rustica', 1), ('Episcomitra cornicula', 1), ('Haliotis tuberculata', 1), ('Acanthonyx lunulatus', 2)) as v(s, r)
where p.nome = 'U'' Vapuri' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Muraena helena', 1), ('Homalopoma sanguineum', 1), ('Phorcus richardi', 1), ('Irus irus', 1), ('Anomia ephippium', 1), ('Arca noae', 1), ('Steromphala umbilicaris', 1), ('Stramonita haemastoma', 1), ('Steromphala varia', 1), ('Mitrella scripta', 1), ('Conus ventricosus', 1), ('Ocenebra edwardsii', 1), ('Columbella rustica', 1), ('Episcomitra cornicula', 1), ('Haliotis tuberculata', 1)) as v(s, r)
where p.nome = 'Formicoli' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Perforatus perforatus', 1), ('Pecten jacobaeus', 1)) as v(s, r)
where p.nome = 'Vadaro' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sardina pilchardus', 1), ('Perforatus perforatus', 3), ('Oblada melanura', 2), ('Symphodus roissali', 1)) as v(s, r)
where p.nome = 'Secca del Tono' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Perforatus perforatus', 1), ('Pecten jacobaeus', 1), ('Serranus scriba', 1)) as v(s, r)
where p.nome = 'Scoglio del Mantineo' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Perforatus perforatus', 1), ('Pecten jacobaeus', 1)) as v(s, r)
where p.nome = 'Scoglio della Galea' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sardina pilchardus', 1), ('Perforatus perforatus', 3), ('Oblada melanura', 2), ('Symphodus roissali', 1)) as v(s, r)
where p.nome = 'L''Ancora Romana' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Serranus scriba', 1), ('Carybdea marsupialis', 3), ('Pelagia noctiluca', 9), ('Velella velella', 1), ('Aequorea forskalea', 2), ('Cotylorhiza tuberculata', 1), ('Bulla striata', 2), ('Calliostoma laugieri', 2), ('Cardita calyculata', 2), ('Chama gryphoides', 2), ('Clanculus cruciatus', 2), ('Columbella rustica', 1), ('Conus ventricosus', 2), ('Tritia pellucida', 1), ('Diodora gibberula', 1), ('Donacilla cornea', 2), ('Glans trapezia', 2), ('Gibbula turbinoides', 2), ('Jujubinus exasperatus', 1), ('Episcomitra cornicula', 2), ('Mytilaster minimus', 2), ('Pisania striata', 2), ('Smaragdia viridis', 2), ('Tricolia pullus', 2), ('Trivia mediterranea', 2), ('Alvania discors', 1), ('Gibbula philberti', 1), ('Clanculus jussieui', 1), ('Varicorbula gibba', 1), ('Aplus dorbignyi', 1), ('Trivia arctica', 1), ('Muricopsis cristata', 1), ('Rissoa auriscalpium', 1), ('Tritia grana', 1), ('Tricolia tenuis', 1), ('Haliotis tuberculata', 1), ('Trimusculus mammillaris', 1), ('Lucinella divaricata', 1), ('Callista chione', 1), ('Steromphala varia', 1), ('Melarhaphe neritoides', 1), ('Rissoina bruguieri', 1), ('Barbatia barbata', 1), ('Lima lima', 1), ('Jujubinus striatus', 1), ('Phorcus articulatus', 1), ('Gibberula miliaria', 1), ('Polititapes aureus', 1), ('Spondylus gaederopus', 1), ('Alvania lineata', 1), ('Stramonita haemastoma', 1), ('Enginella leucozona', 1), ('Mytilus galloprovincialis', 1), ('Ocenebra edwardsii', 1), ('Alvania cimex', 1), ('Hexaplex trunculus', 1), ('Venus verrucosa', 1), ('Limaria hians', 1), ('Luria lurida', 1), ('Aporrhais pespelecani', 1), ('Arca noae', 1), ('Barleeia unifasciata', 1), ('Tricolia speciosa', 1), ('Euthria cornea', 1), ('Anomia ephippium', 1), ('Neverita josephinia', 1), ('Tarantinaea lignaria', 1), ('Tritia incrassata', 1), ('Coralliophila meyendorffii', 1), ('Mitrella scripta', 1), ('Phorcus richardi', 1), ('Tritia neritea', 1), ('Phorcus turbinatus', 1), ('Steromphala umbilicaris', 1), ('Striarca lactea', 1), ('Euspira nitida', 1)) as v(s, r)
where p.nome = 'Secca del Monaco (Capo Vaticano)' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Chromis chromis', 2), ('Sarpa salpa', 2), ('Arbacia lixula', 2), ('Oblada melanura', 3), ('Muraena helena', 1), ('Sabella spallanzanii', 1), ('Diplodus vulgaris', 1), ('Diplodus sargus', 1), ('Thalassoma pavo', 1), ('Symphodus tinca', 1), ('Symphodus roissali', 1), ('Parablennius sanguinolentus', 1), ('Serranus scriba', 1), ('Percnon gibbesi', 1), ('Oedalechilus labeo', 2), ('Velella velella', 1), ('Epinephelus aeneus', 1), ('Cotylorhiza tuberculata', 7), ('Pelagia noctiluca', 8), ('Chrysaora hysoscella', 1), ('Lima lima', 1), ('Columbella rustica', 1), ('Conus ventricosus', 1), ('Hexaplex trunculus', 1), ('Stramonita haemastoma', 1), ('Tritia incrassata', 1), ('Episcomitra cornicula', 1), ('Limaria hians', 1), ('Ocenebra erinaceus', 1), ('Spondylus gaederopus', 1), ('Pisania striata', 1), ('Anomia ephippium', 1), ('Phorcus richardi', 1), ('Bulla striata', 1), ('Fissurella nubecula', 1), ('Phorcus turbinatus', 1), ('Melarhaphe neritoides', 1), ('Coralliophila meyendorffii', 1), ('Steromphala rarilineata', 1), ('Mytilus galloprovincialis', 1), ('Tarantinaea lignaria', 1)) as v(s, r)
where p.nome = 'Tropea Jetty' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sparisoma cretense', 1), ('Spondylus gaederopus', 1), ('Marthasterias glacialis', 1), ('Melarhaphe neritoides', 1), ('Arbacia lixula', 1), ('Coryphoblennius galerita', 1), ('Myriapora truncata', 1), ('Cliona celata', 1), ('Platydoris argo', 1), ('Naria spurca', 1), ('Pelagia noctiluca', 4), ('Leucothea multicornis', 1), ('Rhizostoma pulmo', 1), ('Calcinus tubularis', 1), ('Echinaster sepositus', 1), ('Clavularia crassa', 1), ('Elysia timida', 1), ('Salaria pavo', 1), ('Cotylorhiza tuberculata', 10), ('Apogon imberbis', 1), ('Halocynthia papillosa', 1), ('Flabellina affinis', 1), ('Tethya aurantium', 1), ('Cratena peregrina', 1)) as v(s, r)
where p.nome = 'Isola di Dino' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Coris julis', 1), ('Sphyraena viridensis', 1), ('Sparisoma cretense', 1), ('Sphaerechinus granularis', 1), ('Epinephelus aeneus', 1), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'La Limoncella' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 3), ('Cotylorhiza tuberculata', 1), ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Scogli di Isca' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 19), ('Aequorea forskalea', 1), ('Mnemiopsis leidyi', 2), ('Cotylorhiza tuberculata', 1)) as v(s, r)
where p.nome = 'Grotta delle Corvine (Costa Viola)' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 19), ('Aequorea forskalea', 1), ('Mnemiopsis leidyi', 2), ('Cotylorhiza tuberculata', 1)) as v(s, r)
where p.nome = 'Grotta delle Sirene' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Tursiops truncatus', 1), ('Pelagia noctiluca', 28), ('Cotylorhiza tuberculata', 5), ('Emarginula sicula', 1), ('Diodora dorsata', 1), ('Omalogyra atomus', 2), ('Glycymeris glycymeris', 1), ('Ischnochiton rissoi', 1), ('Volvarina mitrella', 1), ('Crassopleura maravignae', 1), ('Venus verrucosa', 1), ('Calliostoma laugieri', 3), ('Parvicardium scriptum', 1), ('Papillicardium papillosum', 1), ('Williamia gussoni', 1), ('Mitrella scripta', 1), ('Episcomitra cornicula', 1), ('Spisula subtruncata', 1), ('Venus casina', 1), ('Manupecten pesfelis', 1), ('Tenagodus obtusus', 1), ('Alvania discors', 1), ('Gibberula miliaria', 1), ('Mimachlamys varia', 1), ('Barleeia unifasciata', 1), ('Striarca lactea', 1), ('Jujubinus exasperatus', 1), ('Chauvetia brunnea', 1), ('Bittium reticulatum', 1), ('Pseudofusus pulchellus', 1), ('Laevicardium oblongum', 1), ('Limaria hians', 1), ('Tritia lima', 1), ('Turritella turbona', 1), ('Cumia intertexta', 1), ('Payraudeautia intricata', 1), ('Bolma rugosa', 1), ('Monophorus perversus', 1), ('Arca noae', 1), ('Naticarius hebraeus', 1), ('Gari costulata', 1), ('Lentidium mediterraneum', 1), ('Diodora italica', 1), ('Epitonium clathrus', 1), ('Lima lima', 1), ('Acanthochitona fascicularis', 1), ('Ocinebrina aciculata', 1), ('Tricolia pullus', 1), ('Tritia incrassata', 1), ('Kellia suborbicularis', 1), ('Anomia ephippium', 1), ('Varicorbula gibba', 1), ('Acanthocardia aculeata', 1), ('Cyrillia linearis', 1), ('Lucinella divaricata', 1), ('Chamelea gallina', 1), ('Alvania lineata', 1), ('Gouldia minima', 1), ('Pseudofusus rostratus', 1), ('Clausinella fasciata', 1), ('Timoclea ovata', 1), ('Tritia neritea', 1), ('Bulla striata', 1), ('Aequipecten opercularis', 1), ('Jujubinus gravinae', 1), ('Alvania cimex', 1), ('Muricopsis cristata', 1), ('Cavolinia inflexa', 1), ('Pecten jacobaeus', 1), ('Callista chione', 1), ('Pleurotomoides gracilis', 1), ('Barbatia barbata', 1), ('Arcopella balaustina', 1), ('Calyptraea chinensis', 1), ('Akera bullata', 1), ('Glans trapezia', 1), ('Clanculus corallinus', 1), ('Ariosoma balearicum', 1), ('Trachurus trachurus', 1), ('Conger conger', 1), ('Hymenocephalus italicus', 1), ('Lepadogaster lepadogaster', 1), ('Symphodus mediterraneus', 1), ('Centrolabrus melanocercus', 1), ('Trachipterus trachypterus', 1), ('Spicara maena', 1), ('Symphodus ocellatus', 1), ('Actinia mediterranea', 1), ('Calliostoma conulus', 2)) as v(s, r)
where p.nome = 'Faraglioni sommersi di Scilla' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Tursiops truncatus', 1), ('Pelagia noctiluca', 28), ('Cotylorhiza tuberculata', 5), ('Emarginula sicula', 1), ('Diodora dorsata', 1), ('Omalogyra atomus', 2), ('Glycymeris glycymeris', 1), ('Ischnochiton rissoi', 1), ('Volvarina mitrella', 1), ('Crassopleura maravignae', 1), ('Venus verrucosa', 1), ('Calliostoma laugieri', 3), ('Parvicardium scriptum', 1), ('Papillicardium papillosum', 1), ('Williamia gussoni', 1), ('Mitrella scripta', 1), ('Episcomitra cornicula', 1), ('Spisula subtruncata', 1), ('Venus casina', 1), ('Manupecten pesfelis', 1), ('Tenagodus obtusus', 1), ('Alvania discors', 1), ('Gibberula miliaria', 1), ('Mimachlamys varia', 1), ('Barleeia unifasciata', 1), ('Striarca lactea', 1), ('Jujubinus exasperatus', 1), ('Chauvetia brunnea', 1), ('Bittium reticulatum', 1), ('Pseudofusus pulchellus', 1), ('Laevicardium oblongum', 1), ('Limaria hians', 1), ('Tritia lima', 1), ('Turritella turbona', 1), ('Cumia intertexta', 1), ('Payraudeautia intricata', 1), ('Bolma rugosa', 1), ('Monophorus perversus', 1), ('Arca noae', 1), ('Naticarius hebraeus', 1), ('Gari costulata', 1), ('Lentidium mediterraneum', 1), ('Diodora italica', 1), ('Epitonium clathrus', 1), ('Lima lima', 1), ('Acanthochitona fascicularis', 1), ('Ocinebrina aciculata', 1), ('Tricolia pullus', 1), ('Tritia incrassata', 1), ('Kellia suborbicularis', 1), ('Anomia ephippium', 1), ('Varicorbula gibba', 1), ('Acanthocardia aculeata', 1), ('Cyrillia linearis', 1), ('Lucinella divaricata', 1), ('Chamelea gallina', 1), ('Alvania lineata', 1), ('Gouldia minima', 1), ('Pseudofusus rostratus', 1), ('Clausinella fasciata', 1), ('Timoclea ovata', 1), ('Tritia neritea', 1), ('Bulla striata', 1), ('Aequipecten opercularis', 1), ('Jujubinus gravinae', 1), ('Alvania cimex', 1), ('Muricopsis cristata', 1), ('Cavolinia inflexa', 1), ('Pecten jacobaeus', 1), ('Callista chione', 1), ('Pleurotomoides gracilis', 1), ('Barbatia barbata', 1), ('Arcopella balaustina', 1), ('Calyptraea chinensis', 1), ('Akera bullata', 1), ('Glans trapezia', 1), ('Clanculus corallinus', 1), ('Ariosoma balearicum', 1), ('Trachurus trachurus', 1), ('Conger conger', 1), ('Hymenocephalus italicus', 1), ('Lepadogaster lepadogaster', 1), ('Symphodus mediterraneus', 1), ('Centrolabrus melanocercus', 1), ('Trachipterus trachypterus', 1), ('Spicara maena', 1), ('Symphodus ocellatus', 1), ('Actinia mediterranea', 1), ('Calliostoma conulus', 2)) as v(s, r)
where p.nome = 'La Montagna di Scilla' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Tursiops truncatus', 1), ('Pelagia noctiluca', 28), ('Cotylorhiza tuberculata', 5), ('Emarginula sicula', 1), ('Diodora dorsata', 1), ('Omalogyra atomus', 2), ('Glycymeris glycymeris', 1), ('Ischnochiton rissoi', 1), ('Volvarina mitrella', 1), ('Crassopleura maravignae', 1), ('Venus verrucosa', 1), ('Calliostoma laugieri', 3), ('Parvicardium scriptum', 1), ('Papillicardium papillosum', 1), ('Williamia gussoni', 1), ('Mitrella scripta', 1), ('Episcomitra cornicula', 1), ('Spisula subtruncata', 1), ('Venus casina', 1), ('Manupecten pesfelis', 1), ('Tenagodus obtusus', 1), ('Alvania discors', 1), ('Gibberula miliaria', 1), ('Mimachlamys varia', 1), ('Barleeia unifasciata', 1), ('Striarca lactea', 1), ('Jujubinus exasperatus', 1), ('Chauvetia brunnea', 1), ('Bittium reticulatum', 1), ('Pseudofusus pulchellus', 1), ('Laevicardium oblongum', 1), ('Limaria hians', 1), ('Tritia lima', 1), ('Turritella turbona', 1), ('Cumia intertexta', 1), ('Payraudeautia intricata', 1), ('Bolma rugosa', 1), ('Monophorus perversus', 1), ('Arca noae', 1), ('Naticarius hebraeus', 1), ('Gari costulata', 1), ('Lentidium mediterraneum', 1), ('Diodora italica', 1), ('Epitonium clathrus', 1), ('Lima lima', 1), ('Acanthochitona fascicularis', 1), ('Ocinebrina aciculata', 1), ('Tricolia pullus', 1), ('Tritia incrassata', 1), ('Kellia suborbicularis', 1), ('Anomia ephippium', 1), ('Varicorbula gibba', 1), ('Acanthocardia aculeata', 1), ('Cyrillia linearis', 1), ('Lucinella divaricata', 1), ('Chamelea gallina', 1), ('Alvania lineata', 1), ('Gouldia minima', 1), ('Pseudofusus rostratus', 1), ('Clausinella fasciata', 1), ('Timoclea ovata', 1), ('Tritia neritea', 1), ('Bulla striata', 1), ('Aequipecten opercularis', 1), ('Jujubinus gravinae', 1), ('Alvania cimex', 1), ('Muricopsis cristata', 1), ('Cavolinia inflexa', 1), ('Pecten jacobaeus', 1), ('Callista chione', 1), ('Pleurotomoides gracilis', 1), ('Barbatia barbata', 1), ('Arcopella balaustina', 1), ('Calyptraea chinensis', 1), ('Akera bullata', 1), ('Glans trapezia', 1), ('Clanculus corallinus', 1), ('Ariosoma balearicum', 1), ('Trachurus trachurus', 1), ('Conger conger', 1), ('Hymenocephalus italicus', 1), ('Lepadogaster lepadogaster', 1), ('Symphodus mediterraneus', 1), ('Centrolabrus melanocercus', 1), ('Trachipterus trachypterus', 1), ('Spicara maena', 1), ('Symphodus ocellatus', 1), ('Actinia mediterranea', 1), ('Calliostoma conulus', 2)) as v(s, r)
where p.nome = 'La Mpaddata' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Aequorea forskalea', 1), ('Cotylorhiza tuberculata', 4), ('Pelagia noctiluca', 19), ('Emarginula sicula', 1), ('Diodora dorsata', 1), ('Glycymeris glycymeris', 1), ('Volvarina mitrella', 1), ('Venus verrucosa', 1), ('Calliostoma laugieri', 3), ('Spisula subtruncata', 1), ('Venus casina', 1), ('Alvania discors', 1), ('Barleeia unifasciata', 1), ('Bittium reticulatum', 1), ('Omalogyra atomus', 1), ('Laevicardium oblongum', 1), ('Tritia lima', 1), ('Payraudeautia intricata', 1), ('Monophorus perversus', 1), ('Naticarius hebraeus', 1), ('Gari costulata', 1), ('Lentidium mediterraneum', 1), ('Epitonium clathrus', 1), ('Tricolia pullus', 1), ('Varicorbula gibba', 1), ('Acanthocardia aculeata', 1), ('Lucinella divaricata', 1), ('Chamelea gallina', 1), ('Alvania lineata', 1), ('Gouldia minima', 1), ('Clausinella fasciata', 1), ('Tritia neritea', 1), ('Bulla striata', 1), ('Aequipecten opercularis', 1), ('Jujubinus gravinae', 1), ('Alvania cimex', 1), ('Cavolinia inflexa', 1), ('Pecten jacobaeus', 1), ('Callista chione', 1), ('Arcopella balaustina', 1), ('Akera bullata', 1), ('Calliostoma conulus', 2)) as v(s, r)
where p.nome = 'La Secca del Castello' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 2), ('Rhizostoma pulmo', 1), ('Velella velella', 1), ('Physeter macrocephalus', 1)) as v(s, r)
where p.nome = 'La Marinella' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Phronima sedentaria', 1), ('Chauliodus sloani', 2), ('Muraena helena', 1), ('Serranus cabrilla', 1), ('Trachipterus trachypterus', 1), ('Arnoglossus grohmanni', 1)) as v(s, r)
where p.nome = 'La Madonna della Misericordia' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 2), ('Pinctada radiata', 1), ('Brachidontes pharaonis', 1)) as v(s, r)
where p.nome = 'Fiumarella' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 2), ('Pelagia noctiluca', 1), ('Pinctada radiata', 2)) as v(s, r)
where p.nome = 'Bettolina Tedesca' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 2), ('Rhizostoma pulmo', 2), ('Aequorea forskalea', 1)) as v(s, r)
where p.nome = 'Fossa dei Cavallucci Marini' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sphyraena viridensis', 1), ('Tripterygion tripteronotum', 2), ('Percnon gibbesi', 1), ('Cotylorhiza tuberculata', 2)) as v(s, r)
where p.nome = 'Relitto Pasubio' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Relitto Capitan Antonio' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Epinephelus aeneus', 1)) as v(s, r)
where p.nome = 'Relitto Kingdom' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Porpita porpita', 1), ('Rhizostoma pulmo', 3)) as v(s, r)
where p.nome = 'Relitto Cosala' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Gobius geniporus', 3), ('Seriola dumerili', 1), ('Acanthocardia tuberculata', 1), ('Chamelea gallina', 2), ('Rhizostoma pulmo', 6), ('Cotylorhiza tuberculata', 3), ('Porpita porpita', 1)) as v(s, r)
where p.nome = 'Ciccillo' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Gobius geniporus', 3), ('Seriola dumerili', 1), ('Acanthocardia tuberculata', 1), ('Chamelea gallina', 2), ('Rhizostoma pulmo', 6), ('Cotylorhiza tuberculata', 3), ('Porpita porpita', 1)) as v(s, r)
where p.nome = 'La Madonnina' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Gobius geniporus', 3), ('Seriola dumerili', 1), ('Cotylorhiza tuberculata', 4), ('Porpita porpita', 2), ('Rhizostoma pulmo', 2)) as v(s, r)
where p.nome = 'Monaco' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhizostoma pulmo', 12), ('Cotylorhiza tuberculata', 3), ('Porpita porpita', 1)) as v(s, r)
where p.nome = 'Le Vasche di Cassiodoro' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhizostoma pulmo', 11), ('Cotylorhiza tuberculata', 2), ('Porpita porpita', 1)) as v(s, r)
where p.nome = 'La Galleria' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhizostoma pulmo', 12), ('Cotylorhiza tuberculata', 3), ('Porpita porpita', 1)) as v(s, r)
where p.nome = 'Torrazzo' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Gobius geniporus', 3), ('Seriola dumerili', 1), ('Acanthocardia tuberculata', 1), ('Chamelea gallina', 2), ('Rhizostoma pulmo', 5), ('Cotylorhiza tuberculata', 4), ('Porpita porpita', 1)) as v(s, r)
where p.nome = 'I Cavallucci (Soverato)' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 2)) as v(s, r)
where p.nome = 'Capo Colonna' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 1)) as v(s, r)
where p.nome = 'Percorso archeologico di Le Castella' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhizostoma pulmo', 6), ('Salpa maxima', 1), ('Pelagia noctiluca', 1), ('Cotylorhiza tuberculata', 4)) as v(s, r)
where p.nome = 'Relitto di Cala Cicala' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 2), ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Relitto Gunny' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Relitto Bengala' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Secca di Capo Rizzuto' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 2)) as v(s, r)
where p.nome = 'Secca di Capo Bianco' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhizostoma pulmo', 6), ('Salpa maxima', 1), ('Cotylorhiza tuberculata', 4)) as v(s, r)
where p.nome = 'Secca di Capo Piccolo' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 1)) as v(s, r)
where p.nome = 'Relittone' and p.regione = 'calabria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 6), ('Episcomitra zonata', 1), ('Venus casina', 1), ('Fabulina fabula', 1), ('Bryopa aperta', 2), ('Rocellaria dubia', 1), ('Kellia suborbicularis', 1)) as v(s, r)
where p.nome = 'Scoglio del Vervece' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sarpa salpa', 1), ('Parablennius pilicornis', 1), ('Chromis chromis', 1), ('Percnon gibbesi', 1), ('Coris julis', 1), ('Diplodus puntazzo', 1), ('Thalassoma pavo', 1), ('Diplodus sargus', 1), ('Symphodus tinca', 1), ('Gobius incognitus', 1), ('Serranus scriba', 1), ('Anemonia viridis', 1), ('Oblada melanura', 1), ('Atherina boyeri', 1), ('Pelagia noctiluca', 6), ('Episcomitra zonata', 1), ('Venus casina', 1), ('Fabulina fabula', 1), ('Bryopa aperta', 2), ('Rocellaria dubia', 1), ('Kellia suborbicularis', 1)) as v(s, r)
where p.nome = 'Relitto del Vervece' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 6), ('Melarhaphe neritoides', 1)) as v(s, r)
where p.nome = 'Secchetella' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 4), ('Octopus vulgaris', 1), ('Cotylorhiza tuberculata', 1)) as v(s, r)
where p.nome = 'Isolotto di Vetara' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1), ('Cotylorhiza tuberculata', 3), ('Bolma rugosa', 1), ('Caecum trachea', 1), ('Turritella turbona', 2), ('Calyptraea chinensis', 1), ('Centrocardita aculeata', 1), ('Timoclea ovata', 2), ('Tectura virginea', 1), ('Scissurella costata', 2), ('Tetrarca tetragona', 1), ('Pitar rudis', 1), ('Metaxia metaxa', 1), ('Caecum subannulatum', 1), ('Odostomella doliolum', 1), ('Homalopoma sanguineum', 1), ('Tritia lima', 1), ('Creseis acicula', 1), ('Pseudofusus rostratus', 1)) as v(s, r)
where p.nome = 'Punta Campanella' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1), ('Cotylorhiza tuberculata', 2), ('Bolma rugosa', 1), ('Caecum trachea', 1), ('Turritella turbona', 2), ('Calyptraea chinensis', 1), ('Centrocardita aculeata', 1), ('Timoclea ovata', 2), ('Tectura virginea', 1), ('Scissurella costata', 2), ('Tetrarca tetragona', 1), ('Pitar rudis', 1), ('Metaxia metaxa', 1), ('Caecum subannulatum', 1), ('Odostomella doliolum', 1), ('Homalopoma sanguineum', 1), ('Tritia lima', 1), ('Creseis acicula', 1), ('Pseudofusus rostratus', 1)) as v(s, r)
where p.nome = 'Grotta di Mitigliano' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 5), ('Melarhaphe neritoides', 1)) as v(s, r)
where p.nome = 'Grotta dello Zaffiro' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 4), ('Octopus vulgaris', 1), ('Cotylorhiza tuberculata', 1), ('Rissoa similis', 1), ('Barleeia unifasciata', 1), ('Mytilaster solidus', 1)) as v(s, r)
where p.nome = 'Scoglio dello Scrupolo' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 4), ('Octopus vulgaris', 1), ('Cotylorhiza tuberculata', 1), ('Rissoa similis', 1), ('Barleeia unifasciata', 1), ('Mytilaster solidus', 1)) as v(s, r)
where p.nome = 'Punta di Montalto' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 4), ('Octopus vulgaris', 1), ('Rissoa similis', 1), ('Barleeia unifasciata', 1), ('Mytilaster solidus', 1)) as v(s, r)
where p.nome = 'Grotta dell''Isca' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 3), ('Cotylorhiza tuberculata', 3)) as v(s, r)
where p.nome = 'Punta Falcone' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1), ('Cotylorhiza tuberculata', 2), ('Bolma rugosa', 1), ('Caecum trachea', 1), ('Turritella turbona', 2), ('Calyptraea chinensis', 1), ('Centrocardita aculeata', 1), ('Timoclea ovata', 2), ('Tectura virginea', 1), ('Scissurella costata', 2), ('Tetrarca tetragona', 1), ('Pitar rudis', 1), ('Metaxia metaxa', 1), ('Caecum subannulatum', 1), ('Odostomella doliolum', 1), ('Homalopoma sanguineum', 1), ('Tritia lima', 1), ('Creseis acicula', 1), ('Pseudofusus rostratus', 1)) as v(s, r)
where p.nome = 'Fossa Papa' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Octopus vulgaris', 1)) as v(s, r)
where p.nome = 'Grotte di Crapolla' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Stramonita haemastoma', 2), ('Acanthocardia tuberculata', 1), ('Hexaplex trunculus', 2), ('Bolinus brandaris', 1), ('Arca noae', 2), ('Diplodus sargus', 1), ('Episcomitra zonata', 1), ('Typhinellus labiatus', 1)) as v(s, r)
where p.nome = 'Banco di Santa Croce' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 2), ('Actinia mediterranea', 1), ('Phorcus turbinatus', 1)) as v(s, r)
where p.nome = 'Capo di Sorrento' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 2), ('Actinia mediterranea', 1), ('Phorcus turbinatus', 3), ('Sarpa salpa', 1), ('Parablennius pilicornis', 1), ('Chromis chromis', 1), ('Percnon gibbesi', 1), ('Coris julis', 1), ('Diplodus puntazzo', 2), ('Thalassoma pavo', 1), ('Diplodus sargus', 1), ('Symphodus tinca', 1), ('Gobius incognitus', 1), ('Serranus scriba', 2), ('Anemonia viridis', 2), ('Oblada melanura', 1), ('Parablennius gattorugine', 1), ('Atherina boyeri', 1), ('Eriphia verrucosa', 1)) as v(s, r)
where p.nome = 'Baia di Puolo' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Tripterygion tripteronotum', 1), ('Lipophrys trigloides', 1), ('Parablennius incognitus', 1), ('Microlipophrys canevae', 1), ('Heliacus fallaciosus', 1), ('Volvarina mitrella', 1), ('Tritia corniculum', 1), ('Bittium reticulatum', 1), ('Gibberula philippii', 1), ('Ocenebra edwardsii', 1), ('Barleeia unifasciata', 1), ('Steromphala varia', 1), ('Typhinellus labiatus', 1), ('Fabulina fabula', 1), ('Tricolia speciosa', 1), ('Raphitoma echinata', 1), ('Galeodea rugosa', 1), ('Trivia monacha', 1)) as v(s, r)
where p.nome = 'Salto di Tiberio' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Tripterygion tripteronotum', 1), ('Chromis chromis', 1), ('Apogon imberbis', 1), ('Boops boops', 1), ('Diplodus sargus', 1), ('Scorpaena maderensis', 1), ('Pelagia noctiluca', 3), ('Actinia mediterranea', 1), ('Sarpa salpa', 1), ('Thalassoma pavo', 2), ('Symphodus tinca', 1), ('Oedalechilus labeo', 1), ('Diplodus puntazzo', 1), ('Oblada melanura', 1), ('Clibanarius erythropus', 1), ('Stramonita haemastoma', 1)) as v(s, r)
where p.nome = 'Punta Carena' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 6), ('Coris julis', 3), ('Condylactis aurantiaca', 1), ('Thuridilla hopei', 2), ('Diplodus vulgaris', 6), ('Gobius incognitus', 3), ('Serranus scriba', 4), ('Echinaster sepositus', 1), ('Mullus surmuletus', 1), ('Cardites antiquatus', 1), ('Sarpa salpa', 1), ('Sparus aurata', 1), ('Chromis chromis', 2), ('Gari depressa', 1), ('Octopus vulgaris', 1), ('Muraena helena', 1), ('Caloria quatrefagesi', 1), ('Venus verrucosa', 1)) as v(s, r)
where p.nome = 'Parco sommerso di Baia' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 2), ('Rhizostoma pulmo', 1), ('Branchiomma bairdi', 1), ('Pterotrachea coronata', 1), ('Pseudofusus rostratus', 4), ('Bolma rugosa', 2), ('Talochlamys multistriata', 1), ('Haedropleura septangularis', 2), ('Euthria cornea', 3), ('Gracilipurpura craticulata', 2), ('Simnia spelta', 1), ('Cabestana cutacea', 2), ('Diodora graeca', 3), ('Trivia arctica', 4), ('Coralliophila meyendorffii', 2), ('Monoplex corrugatus', 3), ('Aporrhais pespelecani', 2), ('Jujubinus striatus', 2), ('Aequipecten opercularis', 3), ('Monoplex parthenopeus', 1), ('Muricopsis cristata', 4), ('Centrocardita aculeata', 2), ('Tetrarca tetragona', 1), ('Barbatia barbata', 2), ('Gibbula magus', 1), ('Pecten jacobaeus', 1), ('Episcomitra zonata', 2), ('Hexaplex trunculus', 2), ('Tritia incrassata', 2), ('Calliostoma laugieri', 1), ('Raphitoma echinata', 1), ('Turritella turbona', 3), ('Flexopecten flexuosus', 1), ('Pseudofusus pulchellus', 2), ('Tritia lima', 1), ('Erato voluta', 1), ('Pleurotomoides gracilis', 1), ('Rocellaria dubia', 1), ('Laevicardium crassum', 1), ('Janthina pallida', 2), ('Felimare picta', 1), ('Berthella ocellata', 1), ('Tethys fimbria', 1), ('Flexopecten hyalinus', 1), ('Chama gryphoides', 1), ('Mangelia multilineolata', 1), ('Steromphala adansonii', 1), ('Rissoa violacea', 1), ('Bittium reticulatum', 1), ('Mimachlamys varia', 1), ('Tricolia speciosa', 1), ('Moerella donacina', 1), ('Clanculus cruciatus', 1), ('Venerupis corrugata', 1), ('Arca noae', 1), ('Rissoa auriscalpium', 1), ('Naticarius hebraeus', 1), ('Truncatella subcylindrica', 1), ('Chauvetia brunnea', 1), ('Caecum auriculatum', 1), ('Teredo navalis', 1), ('Alvania lanciae', 1), ('Glans trapezia', 1), ('Parvicardium scriptum', 1), ('Venus verrucosa', 1), ('Crisilla semistriata', 1), ('Bulla striata', 1), ('Jujubinus exasperatus', 1), ('Smaragdia viridis', 1), ('Haminoea hydatis', 1), ('Mangelia paciniana', 2), ('Diodora gibberula', 1), ('Odostomella doliolum', 1), ('Alvania cancellata', 1), ('Aplus scacchianus', 1), ('Rissoa similis', 1), ('Cardites antiquatus', 1), ('Rissoa guerinii', 1), ('Musculus costulatus', 1), ('Gibberula miliaria', 1), ('Weinkauffia turgidula', 1), ('Steromphala umbilicaris', 1), ('Steromphala varia', 2), ('Barleeia unifasciata', 1), ('Gouldia minima', 1), ('Caecum subannulatum', 1), ('Ctena decussata', 1), ('Rissoa variabilis', 1), ('Steromphala racketti', 2), ('Conus ventricosus', 1), ('Mangelia unifasciata', 1), ('Alvania carinata', 1), ('Loripes orbiculatus', 1), ('Rissoa ventricosa', 1), ('Limaria hians', 1), ('Irus irus', 1), ('Polititapes aureus', 1), ('Retusa truncatula', 1), ('Rissoa decorata', 1), ('Gibbula ardens', 1), ('Alvania geryonia', 1), ('Nucula nucleus', 1), ('Homalopoma sanguineum', 1), ('Rissoina bruguieri', 1), ('Berthella aurantiaca', 1), ('Ocinebrina aciculata', 1), ('Aptyxis syracusana', 1), ('Notocochlis dillwynii', 1), ('Payraudeautia intricata', 1), ('Enginella leucozona', 1), ('Pseudomangelia vauquelini', 1), ('Tricolia pullus', 1), ('Gibberula philippii', 1), ('Manzonia crassa', 1), ('Alvania lineata', 1), ('Alvania discors', 1), ('Lima lima', 1), ('Cerithiopsis tubercularis', 1), ('Modiolus barbatus', 1), ('Anomia ephippium', 1), ('Gari costulata', 1), ('Clanculus corallinus', 1), ('Monophorus perversus', 1), ('Papillicardium papillosum', 1), ('Aplus dorbignyi', 1), ('Clanculus jussieui', 1), ('Alvania cimex', 1), ('Spisula subtruncata', 1), ('Striarca lactea', 1), ('Alvania lactea', 1), ('Haliotis tuberculata', 1), ('Megastomia conoidea', 2), ('Tricolia tenuis', 1), ('Scissurella costata', 1), ('Lucinella divaricata', 1), ('Trivia mediterranea', 1), ('Lepidopleurus cajetanus', 1), ('Abra alba', 1), ('Pyrgostylus striatulus', 1), ('Phorcus richardi', 1), ('Neverita josephinia', 1), ('Charonia lampas', 1), ('Talisman scrobilator', 1), ('Typhinellus labiatus', 1), ('Pennaria disticha', 1), ('Ensis minor', 1), ('Dosinia lupinus', 1), ('Acanthocardia tuberculata', 1), ('Mactra stultorum', 1)) as v(s, r)
where p.nome = 'Secca di Miseno' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Semicassis undulata', 1), ('Muraena helena', 1), ('Eriphia verrucosa', 1), ('Sepia officinalis', 1), ('Pelagia noctiluca', 5), ('Cotylorhiza tuberculata', 3), ('Retusa umbilicata', 1), ('Pseudofusus pulchellus', 1), ('Clanculus cruciatus', 1), ('Muricopsis cristata', 2), ('Rhyssoplax olivacea', 1), ('Acanthochitona fascicularis', 1), ('Chama gryphoides', 2), ('Ischnochiton rissoi', 1), ('Berthella aurantiaca', 1), ('Striarca lactea', 2), ('Rissoa similis', 1), ('Omalogyra atomus', 1), ('Jujubinus exasperatus', 2), ('Gibbula fanulum', 1), ('Laevicardium crassum', 1), ('Diodora italica', 1), ('Naticarius hebraeus', 1), ('Tritia incrassata', 1), ('Moerella donacina', 1), ('Aptyxis syracusana', 2), ('Gari costulata', 1), ('Clausinella fasciata', 1), ('Aequipecten opercularis', 1), ('Calliostoma conulus', 1), ('Euthria cornea', 2), ('Fissurella nubecula', 1), ('Monoplex corrugatus', 2), ('Neverita josephinia', 1), ('Mimachlamys varia', 1), ('Philine catena', 1), ('Turritella turbona', 1), ('Gibbula magus', 2), ('Naticarius stercusmuscarum', 1), ('Mitrella scripta', 1), ('Ocenebra erinaceus', 1), ('Arca noae', 1), ('Acanthocardia deshayesii', 1), ('Bolma rugosa', 1), ('Cabestana cutacea', 1), ('Hexaplex trunculus', 1), ('Monoplex parthenopeus', 1), ('Crepidula unguiformis', 1), ('Pinna nobilis', 1), ('Leufroyia leufroyi', 1), ('Cyrillia linearis', 1), ('Trivia mediterranea', 1), ('Argonauta argo', 1), ('Zonaria pyrum', 2), ('Pleurobranchus testudinarius', 1), ('Volvulella acuminata', 1), ('Luria lurida', 1), ('Tricolia tenuis', 1), ('Calliostoma granulatum', 1), ('Alvania carinata', 1), ('Naria spurca', 1), ('Tylodina perversa', 1), ('Antalis vulgaris', 1), ('Pleurobranchus membranaceus', 1), ('Haliotis tuberculata', 8)) as v(s, r)
where p.nome = 'Secca di Terra Murata' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Neverita josephinia', 1), ('Raja montagui', 1), ('Phorcus turbinatus', 1), ('Echinolittorina punctata', 1), ('Semicassis undulata', 1), ('Oscarella lobularis', 2), ('Serranus scriba', 2), ('Reteporella grimaldii', 2), ('Octopus vulgaris', 2), ('Paramuricea clavata', 2), ('Pleraplysilla spinifera', 1), ('Aplysina aerophoba', 1), ('Hacelia attenuata', 1), ('Serpula vermicularis', 1), ('Muraena helena', 2), ('Eriphia verrucosa', 1), ('Sepia officinalis', 2), ('Pelagia noctiluca', 5), ('Sphaerechinus granularis', 1), ('Peltodoris atromaculata', 1), ('Coscinasterias tenuispina', 1), ('Halocynthia papillosa', 1), ('Marthasterias glacialis', 1), ('Parablennius pilicornis', 1), ('Echinaster sepositus', 1), ('Cotylorhiza tuberculata', 2), ('Steromphala umbilicaris', 2), ('Gibbula ardens', 1), ('Stramonita haemastoma', 2), ('Haliotis tuberculata', 10), ('Steromphala adansonii', 2), ('Cabestana cutacea', 1), ('Pisania striata', 1), ('Muricopsis cristata', 2), ('Hexaplex trunculus', 2), ('Coralliophila meyendorffii', 1), ('Tarantinaea lignaria', 2), ('Acanthochitona fascicularis', 2), ('Jujubinus striatus', 2), ('Clanculus cruciatus', 2), ('Rhyssoplax olivacea', 2), ('Conus ventricosus', 1), ('Jujubinus exasperatus', 1), ('Crepidula unguiformis', 2), ('Tricolia pullus', 1), ('Columbella rustica', 1), ('Crassopleura maravignae', 2), ('Retusa umbilicata', 1), ('Antalis dentalis', 1), ('Myrtea spinifera', 1), ('Pyrgiscus rufus', 1), ('Elysia viridis', 1), ('Pseudofusus pulchellus', 1), ('Chama gryphoides', 1), ('Ischnochiton rissoi', 1), ('Berthella aurantiaca', 1), ('Striarca lactea', 1), ('Scaphander lignarius', 1), ('Rissoa similis', 1), ('Omalogyra atomus', 1), ('Rocellaria dubia', 1), ('Philine catena', 1), ('Leufroyia leufroyi', 1), ('Cyrillia linearis', 1), ('Trivia mediterranea', 2), ('Mangelia paciniana', 1), ('Parthenina indistincta', 2), ('Setia turriculata', 1), ('Pirenella conica', 1), ('Monoplex corrugatus', 1), ('Aplus scacchianus', 1), ('Argonauta argo', 1), ('Tritia neritea', 1), ('Dischides politus', 1), ('Zonaria pyrum', 2), ('Pleurobranchus testudinarius', 1), ('Volvulella acuminata', 1), ('Thracia pubescens', 1), ('Monoplex parthenopeus', 1), ('Loripinus fragilis', 1), ('Luria lurida', 1), ('Tricolia tenuis', 1), ('Calliostoma granulatum', 1), ('Thracia corbuloides', 1), ('Skeneopsis planorbis', 1), ('Modiolus adriaticus', 1), ('Notocochlis dillwynii', 1), ('Alvania carinata', 1), ('Bornia geoffroyi', 1), ('Naria spurca', 1), ('Typhinellus labiatus', 1), ('Solemya togata', 1), ('Tylodina perversa', 1), ('Antalis vulgaris', 1), ('Donax variegatus', 1), ('Sepiola rondeletii', 1), ('Eulima glabra', 1), ('Pleurobranchus membranaceus', 1)) as v(s, r)
where p.nome = 'Punta Pizzaco' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Ophidiaster ophidianus', 1), ('Sphyraena viridensis', 1), ('Chondrilla nucula', 1), ('Pelagia noctiluca', 6), ('Neverita josephinia', 1), ('Patella ulyssiponensis', 1), ('Phorcus turbinatus', 1), ('Echinolittorina punctata', 1), ('Semicassis undulata', 1), ('Oscarella lobularis', 2), ('Serranus scriba', 2), ('Reteporella grimaldii', 2), ('Octopus vulgaris', 2), ('Paramuricea clavata', 2), ('Pleraplysilla spinifera', 1), ('Aplysina aerophoba', 1), ('Hacelia attenuata', 1), ('Serpula vermicularis', 1), ('Muraena helena', 2), ('Eriphia verrucosa', 1), ('Sepia officinalis', 2), ('Sphaerechinus granularis', 1), ('Peltodoris atromaculata', 2), ('Coscinasterias tenuispina', 1), ('Halocynthia papillosa', 1), ('Marthasterias glacialis', 1), ('Parablennius pilicornis', 1), ('Echinaster sepositus', 1), ('Cotylorhiza tuberculata', 2), ('Steromphala umbilicaris', 2), ('Gibbula ardens', 2), ('Stramonita haemastoma', 2), ('Haliotis tuberculata', 3), ('Steromphala adansonii', 2), ('Cabestana cutacea', 1), ('Pisania striata', 1), ('Muricopsis cristata', 2), ('Hexaplex trunculus', 3), ('Coralliophila meyendorffii', 1), ('Tarantinaea lignaria', 2), ('Acanthochitona fascicularis', 2), ('Jujubinus striatus', 2), ('Clanculus cruciatus', 1), ('Rhyssoplax olivacea', 1), ('Conus ventricosus', 1), ('Jujubinus exasperatus', 1), ('Crepidula unguiformis', 3), ('Tricolia pullus', 2), ('Columbella rustica', 1), ('Crassopleura maravignae', 4), ('Euthria cornea', 1), ('Calliostoma conulus', 1), ('Pseudofusus pulchellus', 2), ('Clanculus corallinus', 1), ('Aplus dorbignyi', 1), ('Steromphala varia', 1), ('Ocenebra erinaceus', 1), ('Manupecten pesfelis', 1), ('Mimachlamys varia', 1), ('Antalis dentalis', 2), ('Emarginula huzardii', 1), ('Calliostoma granulatum', 1), ('Clausinella fasciata', 2), ('Emarginula octaviana', 1), ('Homalopoma sanguineum', 1), ('Tectura virginea', 1), ('Similipecten similis', 1), ('Euspira nitida', 2), ('Calyptraea chinensis', 1), ('Turritella turbona', 2), ('Trivia arctica', 1), ('Flexopecten flexuosus', 2), ('Aporrhais pespelecani', 1), ('Hiatella arctica', 1), ('Pleurotomoides gracilis', 1), ('Myrtea spinifera', 2), ('Aequipecten opercularis', 1), ('Tritia lima', 1), ('Pyrgiscus rufus', 1), ('Serratina serrata', 1), ('Striarca lactea', 1), ('Episcomitra cornicula', 1), ('Lithophaga lithophaga', 1), ('Pseudamussium clavatum', 1), ('Centrocardita aculeata', 1), ('Emarginula adriatica', 1), ('Mangelia unifasciata', 2), ('Diplodonta rotundata', 1), ('Talochlamys multistriata', 1), ('Timoclea ovata', 1), ('Elysia viridis', 1), ('Scaphander lignarius', 1), ('Rocellaria dubia', 1), ('Mangelia paciniana', 1), ('Parthenina indistincta', 2), ('Setia turriculata', 1), ('Pirenella conica', 1), ('Monoplex corrugatus', 1), ('Aplus scacchianus', 1), ('Tritia neritea', 1), ('Dischides politus', 1), ('Thracia pubescens', 1), ('Monoplex parthenopeus', 1), ('Trivia mediterranea', 1), ('Loripinus fragilis', 1), ('Thracia corbuloides', 1), ('Skeneopsis planorbis', 1), ('Modiolus adriaticus', 1), ('Notocochlis dillwynii', 1), ('Bornia geoffroyi', 1), ('Typhinellus labiatus', 1), ('Solemya togata', 1), ('Donax variegatus', 1), ('Sepiola rondeletii', 1), ('Eulima glabra', 1), ('Pleurobranchus membranaceus', 1)) as v(s, r)
where p.nome = 'Punta Solchiaro' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Felimare tricolor', 1), ('Mullus surmuletus', 2), ('Centrostephanus longispinus', 1), ('Hermodice carunculata', 1), ('Serpula vermicularis', 2), ('Protula tubularia', 1), ('Pinna rudis', 1), ('Reteporella mediterranea', 1), ('Thalassoma pavo', 1), ('Parazoanthus axinellae', 2), ('Palinurus elephas', 1), ('Flabellina affinis', 1), ('Pachygrapsus marmoratus', 3), ('Muraena helena', 1), ('Platydoris argo', 1), ('Sabella spallanzanii', 1), ('Pelagia noctiluca', 1), ('Euthria cornea', 1), ('Tricolia pullus', 1), ('Hexaplex trunculus', 1), ('Pseudofusus pulchellus', 1), ('Muricopsis cristata', 1), ('Clanculus corallinus', 1), ('Aplus dorbignyi', 1), ('Steromphala varia', 1), ('Haliotis tuberculata', 1), ('Gibbula ardens', 1), ('Ocenebra erinaceus', 1), ('Glans trapezia', 1), ('Manupecten pesfelis', 1), ('Lima lima', 1), ('Arca noae', 1), ('Simnia spelta', 1), ('Chama gryphoides', 1), ('Spondylus gaederopus', 1), ('Lepidopleurus cajetanus', 1), ('Striarca lactea', 1), ('Euspira macilenta', 1), ('Janthina globosa', 1), ('Schizoporella dunkeri', 1)) as v(s, r)
where p.nome = 'Secca delle Formiche di Vivara' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Peltodoris atromaculata', 2), ('Sparisoma cretense', 1), ('Conger conger', 1), ('Scorpaena maderensis', 1), ('Flabellina affinis', 1), ('Hermodice carunculata', 2), ('Clathrina clathrus', 1), ('Chromis chromis', 1), ('Oblada melanura', 1), ('Rhyssoplax corallina', 1), ('Ischnochiton rissoi', 1), ('Callochiton doriae', 1), ('Calappa granulata', 1), ('Scorpaena scrofa', 1), ('Odostomella doliolum', 1), ('Crisilla semistriata', 1), ('Homalopoma sanguineum', 1), ('Jujubinus striatus', 1), ('Glycymeris glycymeris', 1), ('Caecum auriculatum', 1), ('Caecum subannulatum', 1), ('Gari costulata', 1), ('Scissurella costata', 1), ('Weinkauffia turgidula', 1), ('Schizoporella dunkeri', 1)) as v(s, r)
where p.nome = 'Punta San Pancrazio' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Thalassoma pavo', 2), ('Parablennius sanguinolentus', 2), ('Serranus scriba', 1), ('Crambe crambe', 1), ('Coris julis', 1), ('Sarpa salpa', 1), ('Diplodus sargus', 1), ('Bothus podas', 1), ('Symphodus tinca', 1), ('Pachygrapsus marmoratus', 2), ('Arbacia lixula', 1), ('Velella velella', 1), ('Pelagia noctiluca', 3), ('Phyllangia americana', 1), ('Parazoanthus axinellae', 1)) as v(s, r)
where p.nome = 'Punta Sant''Angelo' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Epinephelus aeneus', 3), ('Cotylorhiza tuberculata', 1), ('Rhizostoma pulmo', 5), ('Velella velella', 1), ('Pelagia noctiluca', 1), ('Phorcus articulatus', 1), ('Phorcus turbinatus', 2), ('Pisania striata', 1), ('Steromphala rarilineata', 2), ('Vermetus triquetrus', 1), ('Gibbula philberti', 2), ('Gregariella petagnae', 2), ('Parthenina indistincta', 1), ('Mytilus galloprovincialis', 3), ('Tricolia pullus', 2), ('Lepidochitona cinerea', 1), ('Ostrea edulis', 1), ('Fissurella nubecula', 3), ('Bittium reticulatum', 3), ('Patella ulyssiponensis', 1), ('Rhyssoplax olivacea', 1), ('Rissoa similis', 2), ('Patella rustica', 1), ('Setia turriculata', 1), ('Melarhaphe neritoides', 2), ('Patella caerulea', 1), ('Phorcus richardi', 2), ('Volvulella acuminata', 1), ('Retusa truncatula', 1), ('Steromphala racketti', 1), ('Chamelea gallina', 1), ('Clanculus corallinus', 1), ('Steromphala varia', 1), ('Lucinella divaricata', 1), ('Haminoea hydatis', 1), ('Tritia mutabilis', 1), ('Alvania cimex', 1), ('Omalogyra atomus', 1), ('Manzonia crassa', 1), ('Anomia ephippium', 1), ('Eulimella acicula', 1), ('Moerella donacina', 1), ('Bornia sebetia', 1), ('Rissoa variabilis', 1), ('Crisilla semistriata', 1), ('Abra alba', 1), ('Fossarus ambiguus', 1), ('Rissoa guerinii', 1), ('Rissoa auriscalpium', 1), ('Caecum auriculatum', 1), ('Haliotis tuberculata', 1), ('Caecum subannulatum', 1), ('Muricopsis cristata', 1), ('Polititapes aureus', 1), ('Gibberula miliaria', 1), ('Arca noae', 1), ('Scissurella costata', 1), ('Homalopoma sanguineum', 1), ('Tornus subcarinatus', 1), ('Philine catena', 1), ('Bulla striata', 1), ('Caecum trachea', 1), ('Weinkauffia turgidula', 1), ('Parastrophia asturiana', 1), ('Alvania lineata', 1), ('Rissoina bruguieri', 1), ('Alvania rudis', 1), ('Galeomma turtoni', 1), ('Limaria hians', 1), ('Flexopecten hyalinus', 1), ('Retusa umbilicata', 1), ('Smaragdia viridis', 1), ('Musculus costulatus', 1), ('Truncatella subcylindrica', 1), ('Mangelia multilineolata', 1), ('Striarca lactea', 1), ('Diodora graeca', 1), ('Irus irus', 1), ('Parvicardium scriptum', 1), ('Ctena decussata', 1), ('Williamia gussoni', 1), ('Diodora gibberula', 1), ('Tarantinaea lignaria', 1), ('Emarginula huzardii', 1), ('Conus ventricosus', 1), ('Pusillina radiata', 1), ('Emarginula octaviana', 1), ('Glans trapezia', 1), ('Barleeia unifasciata', 1), ('Glossus humanus', 1)) as v(s, r)
where p.nome = 'Grotte del Vallone' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Petrosia ficiformis', 2), ('Felimare picta', 1), ('Ophidiaster ophidianus', 1), ('Phorbas tenacior', 1), ('Oblada melanura', 1), ('Astroides calycularis', 2), ('Nerocila bivittata', 1), ('Protula tubularia', 1), ('Tethya aurantium', 1), ('Crambe crambe', 1), ('Pinna nobilis', 1), ('Crepidula unguiformis', 1), ('Luria lurida', 1), ('Hiatella arctica', 1), ('Monophorus perversus', 1), ('Coralliophila meyendorffii', 1), ('Haedropleura septangularis', 1), ('Barleeia unifasciata', 1), ('Metaxia metaxa', 1), ('Rissoina bruguieri', 1), ('Gibberula philippii', 1), ('Steromphala umbilicaris', 1), ('Diodora italica', 1), ('Tricolia speciosa', 1), ('Lucinella divaricata', 1), ('Spondylus gaederopus', 1), ('Gouldia minima', 1), ('Mitrella scripta', 1), ('Conus ventricosus', 1), ('Jujubinus exasperatus', 1), ('Tricolia pullus', 1), ('Arcopella balaustina', 1), ('Pseudofusus pulchellus', 1), ('Moerella donacina', 1), ('Pyrgostylus striatulus', 1), ('Haliotis tuberculata', 1), ('Gibbula ardens', 1), ('Leufroyia leufroyi', 1), ('Clanculus jussieui', 1), ('Aptyxis syracusana', 1), ('Emarginula octaviana', 1), ('Typhinellus labiatus', 1), ('Pseudomangelia vauquelini', 1), ('Hexaplex trunculus', 1), ('Emarginula huzardii', 1), ('Homalopoma sanguineum', 1), ('Clanculus corallinus', 1), ('Ctena decussata', 1), ('Volvarina mitrella', 1), ('Manzonia crassa', 1), ('Nucula nucleus', 1), ('Trivia mediterranea', 1), ('Bittium reticulatum', 1), ('Muricopsis cristata', 1), ('Gibbula fanulum', 1), ('Bulla striata', 1), ('Tectura virginea', 1), ('Bolma rugosa', 1), ('Parvicardium scriptum', 1), ('Arca noae', 1), ('Columbella rustica', 1), ('Smaragdia viridis', 1), ('Venus verrucosa', 1), ('Jujubinus striatus', 1), ('Calliostoma laugieri', 1), ('Glans trapezia', 1), ('Lima lima', 1), ('Cerastoderma glaucum', 1), ('Mimachlamys varia', 1), ('Talisman scrobilator', 1), ('Mangelia unifasciata', 1), ('Mangelia paciniana', 1), ('Episcomitra cornicula', 1), ('Pusillina radiata', 1), ('Eulimella acicula', 1), ('Cyrillia linearis', 1), ('Megastomia conoidea', 1), ('Rissoa similis', 1), ('Clanculus cruciatus', 1), ('Ocinebrina aciculata', 1), ('Limaria hians', 1), ('Calyptraea chinensis', 1), ('Trivia arctica', 1), ('Striarca lactea', 1)) as v(s, r)
where p.nome = 'Grotta di Santa Maria' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Petrosia ficiformis', 2), ('Felimare picta', 1), ('Ophidiaster ophidianus', 1), ('Phorbas tenacior', 1), ('Oblada melanura', 1), ('Astroides calycularis', 2), ('Nerocila bivittata', 1), ('Protula tubularia', 1), ('Tethya aurantium', 1), ('Crambe crambe', 1), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'La Cattedrale' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cestum veneris', 1), ('Cotylorhiza tuberculata', 3)) as v(s, r)
where p.nome = 'Grotta Chiacchio' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 6), ('Felimare picta', 1), ('Chamelea gallina', 1), ('Patella caerulea', 2), ('Phorcus turbinatus', 1), ('Lithognathus mormyrus', 2), ('Coris julis', 2), ('Symphodus tinca', 3), ('Sarpa salpa', 6), ('Diplodus vulgaris', 4), ('Serranus scriba', 1), ('Oblada melanura', 2), ('Parablennius sanguinolentus', 1), ('Paracerceis sculpta', 2), ('Paranthura japonica', 2), ('Caprella scaura', 1), ('Platynereis dumerilii', 16), ('Bothus podas', 1), ('Symphodus melops', 1), ('Gobius bucchichi', 1), ('Ostrea edulis', 1), ('Sabella spallanzanii', 30)) as v(s, r)
where p.nome = 'Mezza Torre' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Felimare tricolor', 1), ('Mullus surmuletus', 2), ('Centrostephanus longispinus', 1), ('Hermodice carunculata', 1), ('Chamelea gallina', 1), ('Patella caerulea', 2), ('Actinia mediterranea', 1), ('Phorcus turbinatus', 1), ('Percnon gibbesi', 1), ('Serpula vermicularis', 2), ('Protula tubularia', 1), ('Pinna rudis', 1), ('Reteporella mediterranea', 1), ('Thalassoma pavo', 1), ('Parazoanthus axinellae', 2), ('Palinurus elephas', 1), ('Flabellina affinis', 1), ('Pachygrapsus marmoratus', 3), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Pereionotus testudo', 1), ('Muraena helena', 1), ('Platydoris argo', 1), ('Sabella spallanzanii', 1), ('Paracerceis sculpta', 1), ('Caprella scaura', 1), ('Paranthura japonica', 1), ('Gammarella fucicola', 2), ('Pelagia noctiluca', 4), ('Cotylorhiza tuberculata', 3), ('Platynereis dumerilii', 26), ('Branchiomma bairdi', 1), ('Rhizostoma pulmo', 1), ('Mesanthura romulea', 1), ('Velella velella', 1)) as v(s, r)
where p.nome = 'Secca del Faraglione (Ischia)' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Thalassoma pavo', 4), ('Parablennius sanguinolentus', 4), ('Serranus scriba', 1), ('Crambe crambe', 1), ('Coris julis', 2), ('Sarpa salpa', 3), ('Diplodus sargus', 1), ('Bothus podas', 1), ('Symphodus tinca', 1), ('Pachygrapsus marmoratus', 2), ('Scartella cristata', 1), ('Coryphoblennius galerita', 2), ('Microlipophrys canevae', 1), ('Clinitrachus argentatus', 1), ('Serranus cabrilla', 1), ('Aidablennius sphynx', 3), ('Symphodus bailloni', 1), ('Chromis chromis', 1), ('Tripterygion tripteronotum', 3), ('Symphodus ocellatus', 1), ('Symphodus melops', 1), ('Lipophrys trigloides', 2), ('Parablennius gattorugine', 1), ('Oedalechilus labeo', 1), ('Diplodus vulgaris', 1)) as v(s, r)
where p.nome = 'La Nave (Ischia)' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Calappa granulata', 1), ('Pelagia noctiluca', 1), ('Schizoporella dunkeri', 1)) as v(s, r)
where p.nome = 'Il Felice' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Ischnochiton rissoi', 1), ('Pelagia noctiluca', 1), ('Platynereis dumerilii', 7), ('Cotylorhiza tuberculata', 3), ('Aequorea forskalea', 1), ('Rhizostoma pulmo', 1), ('Carybdea marsupialis', 1), ('Mesanthura romulea', 1), ('Spicara maena', 1), ('Boops boops', 1), ('Bothus podas', 1), ('Atherina boyeri', 1), ('Symphodus tinca', 1)) as v(s, r)
where p.nome = 'Secca del Bell''Ommo' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Felimare tricolor', 1), ('Mullus surmuletus', 2), ('Centrostephanus longispinus', 1), ('Hermodice carunculata', 1), ('Actinia mediterranea', 1), ('Percnon gibbesi', 1), ('Serpula vermicularis', 2), ('Protula tubularia', 1), ('Pinna rudis', 1), ('Reteporella mediterranea', 1), ('Thalassoma pavo', 1), ('Parazoanthus axinellae', 2), ('Palinurus elephas', 1), ('Flabellina affinis', 1), ('Pachygrapsus marmoratus', 3), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Pereionotus testudo', 1), ('Muraena helena', 1), ('Platydoris argo', 1), ('Sabella spallanzanii', 1), ('Pelagia noctiluca', 3), ('Cotylorhiza tuberculata', 3), ('Branchiomma bairdi', 2), ('Mesanthura romulea', 1), ('Gammarella fucicola', 1), ('Velella velella', 1), ('Lutraria angustior', 1), ('Glans trapezia', 1), ('Manupecten pesfelis', 1), ('Lima lima', 1), ('Arca noae', 1), ('Simnia spelta', 1), ('Chama gryphoides', 1), ('Spondylus gaederopus', 1), ('Lepidopleurus cajetanus', 1), ('Striarca lactea', 1), ('Euspira macilenta', 1), ('Janthina globosa', 1), ('Schizoporella dunkeri', 1)) as v(s, r)
where p.nome = 'Secca delle Formiche (Ischia)' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 2), ('Pelagia noctiluca', 5), ('Rhizostoma pulmo', 2), ('Carybdea marsupialis', 2)) as v(s, r)
where p.nome = 'Faraglioni di Capri' and p.regione = 'campania'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Serranus scriba', 1), ('Maja crispata', 1), ('Eriphia verrucosa', 1), ('Mnemiopsis leidyi', 1), ('Magallana gigas', 1), ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Miramare' and p.regione = 'friuli'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Serranus scriba', 1), ('Maja crispata', 1), ('Eriphia verrucosa', 1), ('Mnemiopsis leidyi', 1), ('Magallana gigas', 1)) as v(s, r)
where p.nome = 'Grignano' and p.regione = 'friuli'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Symphodus tinca', 2), ('Diplodus vulgaris', 3), ('Serranus scriba', 6), ('Diplodus puntazzo', 5), ('Chrysaora hysoscella', 1), ('Eriphia verrucosa', 2), ('Anemonia viridis', 1), ('Parablennius sanguinolentus', 2), ('Sparus aurata', 2), ('Sarpa salpa', 2)) as v(s, r)
where p.nome = 'Topolini di Barcola' and p.regione = 'friuli'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Magallana gigas', 1), ('Steromphala rarilineata', 1), ('Phorcus turbinatus', 3), ('Sepia officinalis', 1), ('Phorcus mutabilis', 3), ('Sparus aurata', 1), ('Eriphia verrucosa', 1), ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Parco Caravella' and p.regione = 'friuli'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Magallana gigas', 3), ('Steromphala rarilineata', 1), ('Phorcus turbinatus', 3), ('Sepia officinalis', 1), ('Phorcus mutabilis', 3), ('Sparus aurata', 1)) as v(s, r)
where p.nome = 'Spiaggia di Castelreggio · Molch' and p.regione = 'friuli'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Gobius niger', 4), ('Sparus aurata', 1), ('Serranus hepatus', 2), ('Sabella spallanzanii', 1), ('Cereus pedunculatus', 1), ('Protula tubularia', 1), ('Parablennius incognitus', 4), ('Diplodus puntazzo', 1), ('Maja crispata', 1), ('Tripterygion tripteronotum', 2), ('Symphodus cinereus', 1), ('Aidablennius sphynx', 1), ('Parablennius gattorugine', 1), ('Serpula vermicularis', 1), ('Microlipophrys dalmatinus', 1), ('Pachygrapsus marmoratus', 1)) as v(s, r)
where p.nome = 'Punta Sottile' and p.regione = 'friuli'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 2)) as v(s, r)
where p.nome = 'Molo IV' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 2)) as v(s, r)
where p.nome = 'Gorgonia Gialla Rossa' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 2)) as v(s, r)
where p.nome = 'Punta Pascone' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Thuridilla hopei', 1), ('Velella velella', 1), ('Pelagia noctiluca', 7), ('Mnemiopsis leidyi', 1), ('Salpa maxima', 1), ('Parablennius incognitus', 1), ('Aidablennius sphynx', 1)) as v(s, r)
where p.nome = 'Punta della Madonna' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Chrysaora hysoscella', 1), ('Cotylorhiza tuberculata', 1)) as v(s, r)
where p.nome = 'Le Formiche' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 2), ('Cotylorhiza tuberculata', 1), ('Pelagia noctiluca', 2), ('Rhizostoma pulmo', 8)) as v(s, r)
where p.nome = 'Secche di Tor Paterno' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Phtisica marina', 1)) as v(s, r)
where p.nome = 'Secca di Costacuti' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Rhizostoma pulmo', 2), ('Thuridilla hopei', 1), ('Carcinus aestuarii', 1)) as v(s, r)
where p.nome = 'Punta Rossa (Circeo)' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Cotylorhiza tuberculata', 1), ('Carybdea marsupialis', 1), ('Pelagia noctiluca', 2), ('Rhizostoma pulmo', 1), ('Acteon tornatilis', 1), ('Euspira macilenta', 1), ('Ditrupa arietina', 8), ('Antalis dentalis', 1), ('Muricopsis cristata', 1), ('Euspira nitida', 1)) as v(s, r)
where p.nome = 'I Piloni' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Cotylorhiza tuberculata', 1), ('Carybdea marsupialis', 1), ('Pelagia noctiluca', 2), ('Rhizostoma pulmo', 1), ('Pharus legumen', 1), ('Varicorbula gibba', 1), ('Euspira guilleminii', 1), ('Spisula subtruncata', 1), ('Abra alba', 1), ('Peronidia albicans', 1), ('Tritia mutabilis', 1), ('Tritia varicosa', 1), ('Acteon tornatilis', 1), ('Euspira macilenta', 1), ('Ditrupa arietina', 8), ('Antalis dentalis', 1), ('Muricopsis cristata', 1), ('Euspira nitida', 1)) as v(s, r)
where p.nome = 'La Franata' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Thuridilla hopei', 1), ('Pelagia noctiluca', 6), ('Velella velella', 1), ('Rhizostoma pulmo', 1), ('Gouldia minima', 1), ('Cavolinia inflexa', 1)) as v(s, r)
where p.nome = 'Faro della Guardia Ovest' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 1)) as v(s, r)
where p.nome = 'Secca di Punta Papa' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 2), ('Pelagia noctiluca', 6), ('Rhizostoma pulmo', 1), ('Xyrichtys novacula', 1)) as v(s, r)
where p.nome = 'Secca del Dito' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Chrysaora hysoscella', 1)) as v(s, r)
where p.nome = 'Isolotto di Gavi' and p.regione = 'lazio'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pelagia noctiluca', 1), ('Coris julis', 23), ('Epinephelus marginatus', 25), ('Pempheris rhomboidea', 24), ('Serranus scriba', 25), ('Torquigener flavimaculosus', 25), ('Fistularia commersonii', 23), ('Pterois miles', 24), ('Parupeneus forsskali', 25), ('Siganus rivulatus', 27), ('Serranus cabrilla', 24), ('Siganus luridus', 26), ('Thalassoma pavo', 25), ('Sparisoma cretense', 25), ('Stephanolepis diaspros', 25), ('Sarpa salpa', 22)) as v(s, r)
where p.nome = 'Cristo degli Abissi' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 2), ('Diplodus vulgaris', 1), ('Serranus scriba', 24), ('Oblada melanura', 1), ('Sarpa salpa', 24), ('Apogon imberbis', 2), ('Parablennius zvonimiri', 1), ('Pagurus anachoretus', 1), ('Eriphia verrucosa', 1), ('Siganus rivulatus', 23), ('Pterois miles', 23), ('Stephanolepis diaspros', 23), ('Pempheris rhomboidea', 23), ('Thalassoma pavo', 23), ('Coris julis', 23), ('Siganus luridus', 23), ('Epinephelus marginatus', 23), ('Serranus cabrilla', 23), ('Fistularia commersonii', 23), ('Sparisoma cretense', 23), ('Parupeneus forsskali', 23), ('Torquigener flavimaculosus', 23)) as v(s, r)
where p.nome = 'Punta Chiappa Ponente' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1), ('Diplodus vulgaris', 1), ('Serranus scriba', 28), ('Oblada melanura', 1), ('Sarpa salpa', 28), ('Apogon imberbis', 2), ('Parablennius zvonimiri', 1), ('Pagurus anachoretus', 1), ('Eriphia verrucosa', 1), ('Siganus rivulatus', 27), ('Pterois miles', 27), ('Stephanolepis diaspros', 27), ('Pempheris rhomboidea', 27), ('Thalassoma pavo', 27), ('Coris julis', 27), ('Siganus luridus', 27), ('Epinephelus marginatus', 27), ('Serranus cabrilla', 27), ('Fistularia commersonii', 27), ('Sparisoma cretense', 27), ('Parupeneus forsskali', 27), ('Torquigener flavimaculosus', 27)) as v(s, r)
where p.nome = 'Punta Chiappa Levante · Grotta dei gamberi' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pelagia noctiluca', 1), ('Diplodus vulgaris', 1), ('Serranus scriba', 28), ('Oblada melanura', 1), ('Sarpa salpa', 28), ('Apogon imberbis', 2), ('Parablennius zvonimiri', 1), ('Pagurus anachoretus', 1), ('Eriphia verrucosa', 1), ('Siganus rivulatus', 27), ('Pterois miles', 27), ('Stephanolepis diaspros', 27), ('Pempheris rhomboidea', 27), ('Thalassoma pavo', 27), ('Coris julis', 27), ('Siganus luridus', 27), ('Epinephelus marginatus', 27), ('Serranus cabrilla', 27), ('Fistularia commersonii', 27), ('Sparisoma cretense', 27), ('Parupeneus forsskali', 27), ('Torquigener flavimaculosus', 27)) as v(s, r)
where p.nome = 'Secca dell''Isuela' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pelagia noctiluca', 2), ('Diplodus vulgaris', 1), ('Serranus scriba', 19), ('Oblada melanura', 1), ('Sarpa salpa', 21), ('Apogon imberbis', 2), ('Parablennius zvonimiri', 1), ('Pagurus anachoretus', 1), ('Eriphia verrucosa', 1), ('Siganus rivulatus', 20), ('Pterois miles', 19), ('Stephanolepis diaspros', 19), ('Pempheris rhomboidea', 18), ('Thalassoma pavo', 19), ('Coris julis', 17), ('Siganus luridus', 19), ('Epinephelus marginatus', 20), ('Serranus cabrilla', 17), ('Fistularia commersonii', 18), ('Sparisoma cretense', 20), ('Parupeneus forsskali', 17), ('Torquigener flavimaculosus', 23)) as v(s, r)
where p.nome = 'Punta della Targhetta' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pelagia noctiluca', 2), ('Diplodus vulgaris', 1), ('Serranus scriba', 20), ('Oblada melanura', 1), ('Sarpa salpa', 20), ('Apogon imberbis', 2), ('Parablennius zvonimiri', 1), ('Pagurus anachoretus', 1), ('Eriphia verrucosa', 1), ('Siganus rivulatus', 20), ('Pterois miles', 20), ('Coris julis', 18), ('Stephanolepis diaspros', 20), ('Epinephelus marginatus', 20), ('Pempheris rhomboidea', 21), ('Thalassoma pavo', 20), ('Torquigener flavimaculosus', 21), ('Fistularia commersonii', 21), ('Siganus luridus', 20), ('Parupeneus forsskali', 20), ('Serranus cabrilla', 22), ('Sparisoma cretense', 19)) as v(s, r)
where p.nome = 'Grotta dell''Eremita' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pelagia noctiluca', 1), ('Coris julis', 23), ('Epinephelus marginatus', 25), ('Pempheris rhomboidea', 23), ('Serranus scriba', 25), ('Torquigener flavimaculosus', 25), ('Fistularia commersonii', 22), ('Pterois miles', 24), ('Parupeneus forsskali', 24), ('Siganus rivulatus', 26), ('Serranus cabrilla', 22), ('Siganus luridus', 26), ('Thalassoma pavo', 25), ('Sparisoma cretense', 25), ('Stephanolepis diaspros', 24), ('Sarpa salpa', 22)) as v(s, r)
where p.nome = 'Punta della Torretta' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pelagia noctiluca', 1), ('Coris julis', 23), ('Epinephelus marginatus', 25), ('Pempheris rhomboidea', 25), ('Serranus scriba', 25), ('Torquigener flavimaculosus', 25), ('Fistularia commersonii', 23), ('Pterois miles', 25), ('Parupeneus forsskali', 27), ('Siganus rivulatus', 27), ('Serranus cabrilla', 24), ('Siganus luridus', 27), ('Thalassoma pavo', 25), ('Sparisoma cretense', 25), ('Stephanolepis diaspros', 25), ('Sarpa salpa', 23)) as v(s, r)
where p.nome = 'Punta dell''Indiano' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Tethys fimbria', 1), ('Pelagia noctiluca', 1), ('Coris julis', 22), ('Epinephelus marginatus', 24), ('Pempheris rhomboidea', 23), ('Serranus scriba', 24), ('Torquigener flavimaculosus', 25), ('Fistularia commersonii', 22), ('Pterois miles', 24), ('Parupeneus forsskali', 24), ('Siganus rivulatus', 25), ('Serranus cabrilla', 22), ('Siganus luridus', 26), ('Thalassoma pavo', 24), ('Sparisoma cretense', 24), ('Stephanolepis diaspros', 24), ('Sarpa salpa', 22)) as v(s, r)
where p.nome = 'Dragone' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 1), ('Chromis chromis', 2), ('Oblada melanura', 2), ('Velella velella', 1), ('Tethys fimbria', 1), ('Pelagia noctiluca', 2)) as v(s, r)
where p.nome = 'Colombara' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 1), ('Chromis chromis', 2), ('Oblada melanura', 2), ('Velella velella', 1), ('Tethys fimbria', 1), ('Pelagia noctiluca', 3), ('Spondyliosoma cantharus', 1)) as v(s, r)
where p.nome = 'Secca Gonzatti' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 1), ('Chromis chromis', 2), ('Oblada melanura', 2), ('Velella velella', 1), ('Tethys fimbria', 1), ('Pelagia noctiluca', 3), ('Spondyliosoma cantharus', 1)) as v(s, r)
where p.nome = 'Targa Gonzatti' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 1), ('Chromis chromis', 2), ('Oblada melanura', 2), ('Tethys fimbria', 1), ('Pelagia noctiluca', 2), ('Spondyliosoma cantharus', 1)) as v(s, r)
where p.nome = 'Scoglio del Raviolo' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 1), ('Chromis chromis', 2), ('Oblada melanura', 2), ('Tethys fimbria', 1), ('Pelagia noctiluca', 2), ('Spondyliosoma cantharus', 1)) as v(s, r)
where p.nome = 'Testa del Leone' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 1), ('Chromis chromis', 2), ('Oblada melanura', 2), ('Tethys fimbria', 1), ('Pelagia noctiluca', 2), ('Spondyliosoma cantharus', 1)) as v(s, r)
where p.nome = 'Scoglio del Diamante' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 1), ('Chromis chromis', 2), ('Oblada melanura', 2), ('Tethys fimbria', 1), ('Pelagia noctiluca', 2), ('Spondyliosoma cantharus', 1), ('Torquigener flavimaculosus', 1), ('Epinephelus marginatus', 1), ('Sparisoma cretense', 1)) as v(s, r)
where p.nome = 'Punta Vessinaro' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 1), ('Chromis chromis', 2), ('Oblada melanura', 2), ('Tethys fimbria', 1), ('Pelagia noctiluca', 2), ('Torquigener flavimaculosus', 4), ('Epinephelus marginatus', 4), ('Sparisoma cretense', 4), ('Serranus cabrilla', 4), ('Fistularia commersonii', 4), ('Sarpa salpa', 4), ('Pempheris rhomboidea', 4), ('Serranus scriba', 4), ('Thalassoma pavo', 4), ('Stephanolepis diaspros', 4), ('Siganus luridus', 4), ('Parupeneus forsskali', 4), ('Pterois miles', 4), ('Siganus rivulatus', 4), ('Coris julis', 4)) as v(s, r)
where p.nome = 'Casa del Sindaco' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Tethys fimbria', 1), ('Pelagia noctiluca', 1), ('Coris julis', 20), ('Epinephelus marginatus', 23), ('Pempheris rhomboidea', 23), ('Serranus scriba', 24), ('Torquigener flavimaculosus', 23), ('Fistularia commersonii', 22), ('Pterois miles', 23), ('Parupeneus forsskali', 24), ('Siganus rivulatus', 24), ('Serranus cabrilla', 21), ('Siganus luridus', 25), ('Thalassoma pavo', 23), ('Sparisoma cretense', 24), ('Stephanolepis diaspros', 23), ('Sarpa salpa', 19)) as v(s, r)
where p.nome = 'Punta dell''Altare' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 1), ('Chromis chromis', 2), ('Oblada melanura', 2), ('Tethys fimbria', 1), ('Pelagia noctiluca', 2), ('Torquigener flavimaculosus', 4), ('Epinephelus marginatus', 4), ('Sparisoma cretense', 4), ('Serranus cabrilla', 4), ('Fistularia commersonii', 4), ('Sarpa salpa', 4), ('Pempheris rhomboidea', 4), ('Serranus scriba', 4), ('Thalassoma pavo', 4), ('Stephanolepis diaspros', 4), ('Siganus luridus', 4), ('Parupeneus forsskali', 4), ('Pterois miles', 4), ('Siganus rivulatus', 4), ('Coris julis', 4)) as v(s, r)
where p.nome = 'Punta del Faro di Portofino' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Tethys fimbria', 1), ('Pelagia noctiluca', 1), ('Coris julis', 23), ('Epinephelus marginatus', 26), ('Pempheris rhomboidea', 25), ('Serranus scriba', 25), ('Torquigener flavimaculosus', 25), ('Fistularia commersonii', 23), ('Pterois miles', 25), ('Parupeneus forsskali', 27), ('Siganus rivulatus', 27), ('Serranus cabrilla', 24), ('Siganus luridus', 27), ('Thalassoma pavo', 25), ('Sparisoma cretense', 25), ('Stephanolepis diaspros', 25), ('Sarpa salpa', 23)) as v(s, r)
where p.nome = 'Relitto Mohawk Deer' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sparisoma cretense', 1), ('Chromis chromis', 3), ('Diplodus sargus', 1), ('Oblada melanura', 2), ('Tethys fimbria', 1), ('Pelagia noctiluca', 2), ('Spondyliosoma cantharus', 1)) as v(s, r)
where p.nome = 'Relitto Genova (Paraggi)' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pinna rudis', 1), ('Dactylopterus volitans', 1), ('Velella velella', 5), ('Pelagia noctiluca', 2), ('Steromphala rarilineata', 1), ('Phorcus richardi', 1)) as v(s, r)
where p.nome = 'Relitto Pelagosa' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Anthias anthias', 1), ('Epinephelus marginatus', 1), ('Boops boops', 1), ('Sparus aurata', 1), ('Diplodus puntazzo', 1), ('Diplodus vulgaris', 1), ('Antipathella subpinnata', 1)) as v(s, r)
where p.nome = 'Relitto Haven' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 2), ('Cotylorhiza tuberculata', 1), ('Pelagia noctiluca', 2), ('Rhizostoma pulmo', 2), ('Turritellinella tricarinata', 2), ('Naticarius hebraeus', 1), ('Solecurtus strigilatus', 1), ('Laevicardium oblongum', 2), ('Acanthocardia echinata', 1), ('Acanthocardia aculeata', 1), ('Bolinus brandaris', 1), ('Tritia mutabilis', 1), ('Callista chione', 2), ('Bolma rugosa', 3), ('Laevicardium crassum', 1), ('Manupecten pesfelis', 5), ('Pecten jacobaeus', 4), ('Antalis vulgaris', 1), ('Cabestana cutacea', 1), ('Galeodea echinophora', 1), ('Monoplex corrugatus', 1), ('Haliotis tuberculata', 1), ('Antalis inaequicostata', 1), ('Rocellaria dubia', 1), ('Talisman scrobilator', 1), ('Semicassis undulata', 1), ('Scaphander lignarius', 1), ('Luria lurida', 1), ('Flexopecten glaber', 1), ('Arca noae', 2), ('Barbatia barbata', 1), ('Talochlamys multistriata', 1), ('Flexopecten flexuosus', 2), ('Pododesmus patelliformis', 1), ('Aequipecten opercularis', 1), ('Mimachlamys varia', 2), ('Lima lima', 1), ('Gari costulata', 1), ('Serratina serrata', 1), ('Acanthocardia spinosa', 1), ('Pitar rudis', 1), ('Venus verrucosa', 1), ('Tonna galea', 1), ('Thracia pubescens', 1), ('Thracia corbuloides', 1), ('Felimare orsinii', 1), ('Abra alba', 2), ('Calliostoma laugieri', 1)) as v(s, r)
where p.nome = 'Gallinara · Punta Falconara' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Lithophaga lithophaga', 1), ('Stramonita haemastoma', 1), ('Chromis chromis', 2), ('Irus irus', 1), ('Hexaplex trunculus', 1), ('Atherina boyeri', 1), ('Symphodus tinca', 1), ('Paracentrotus lividus', 1), ('Diplodus sargus', 1), ('Sarpa salpa', 2), ('Coris julis', 2), ('Serranus scriba', 2), ('Scorpaena scrofa', 1), ('Thalassoma pavo', 1), ('Oblada melanura', 1), ('Pelagia noctiluca', 2), ('Antedon mediterranea', 1)) as v(s, r)
where p.nome = 'Secca di Dante' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 1), ('Sarpa salpa', 1), ('Coris julis', 1), ('Serranus scriba', 1), ('Chromis chromis', 1), ('Scorpaena scrofa', 1), ('Thalassoma pavo', 1)) as v(s, r)
where p.nome = 'Secca del Tinetto' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus sargus', 1), ('Sarpa salpa', 2), ('Coris julis', 2), ('Serranus scriba', 2), ('Chromis chromis', 1), ('Scorpaena scrofa', 1), ('Thalassoma pavo', 1), ('Oblada melanura', 1)) as v(s, r)
where p.nome = 'Grotta del Tinetto' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Lithophaga lithophaga', 1), ('Stramonita haemastoma', 1), ('Chromis chromis', 1), ('Irus irus', 1), ('Hexaplex trunculus', 1), ('Atherina boyeri', 1), ('Symphodus tinca', 1), ('Sarpa salpa', 1), ('Paracentrotus lividus', 1)) as v(s, r)
where p.nome = 'Punta Persico' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Lithophaga lithophaga', 1), ('Stramonita haemastoma', 1), ('Chromis chromis', 1), ('Irus irus', 1), ('Hexaplex trunculus', 1), ('Atherina boyeri', 1), ('Symphodus tinca', 1), ('Sarpa salpa', 1), ('Paracentrotus lividus', 1), ('Hydroides elegans', 21)) as v(s, r)
where p.nome = 'Grotta Arpaia (Byron)' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Octopus vulgaris', 1)) as v(s, r)
where p.nome = 'Parete di Punta Montenero' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Lithophaga lithophaga', 1), ('Stramonita haemastoma', 2), ('Irus irus', 1), ('Hexaplex trunculus', 1), ('Diplodus sargus', 2), ('Sarpa salpa', 3), ('Coris julis', 3), ('Serranus scriba', 3), ('Chromis chromis', 1), ('Scorpaena scrofa', 1), ('Thalassoma pavo', 1), ('Oblada melanura', 1), ('Pelagia noctiluca', 2), ('Tripterygion tripteronotum', 1), ('Mullus surmuletus', 1), ('Symphodus tinca', 1), ('Sabella spallanzanii', 1), ('Symphodus doderleini', 1), ('Diplodus vulgaris', 1), ('Hypleurochilus bananensis', 1), ('Microlipophrys canevae', 1), ('Anemonia viridis', 1)) as v(s, r)
where p.nome = 'Parete del Tino' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Lithophaga lithophaga', 1), ('Stramonita haemastoma', 1), ('Chromis chromis', 1), ('Irus irus', 1), ('Hexaplex trunculus', 1), ('Atherina boyeri', 1), ('Symphodus tinca', 1), ('Sarpa salpa', 2), ('Paracentrotus lividus', 1), ('Serranus scriba', 1), ('Coris julis', 1), ('Oblada melanura', 1)) as v(s, r)
where p.nome = 'Cala Grande (Palmaria)' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus vulgaris', 1), ('Diplodus sargus', 1), ('Symphodus tinca', 2), ('Coryphoblennius galerita', 1), ('Arbacia lixula', 1), ('Thalassoma pavo', 1), ('Sarpa salpa', 1), ('Parablennius zvonimiri', 1), ('Oedalechilus labeo', 1), ('Eriphia verrucosa', 1), ('Chromis chromis', 1), ('Chondrosia reniformis', 1), ('Oblada melanura', 1), ('Parablennius pilicornis', 1), ('Palaemon elegans', 1), ('Coris julis', 1), ('Serranus scriba', 1), ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Conus ventricosus', 1), ('Pelagia noctiluca', 2), ('Velella velella', 4), ('Manupecten pesfelis', 1), ('Luria lurida', 1), ('Naria spurca', 1), ('Spicara maena', 1), ('Lepidopleurus cajetanus', 1), ('Gari depressa', 2), ('Coralliophila meyendorffii', 1), ('Jujubinus exasperatus', 1), ('Steromphala varia', 1), ('Callista chione', 2), ('Chama gryphoides', 1), ('Rhyssoplax olivacea', 1), ('Stramonita haemastoma', 1), ('Antalis vulgaris', 2), ('Pitar rudis', 2), ('Venus verrucosa', 2), ('Papillicardium papillosum', 1), ('Cardita calyculata', 1), ('Clausinella fasciata', 1), ('Phorcus richardi', 1), ('Hexaplex trunculus', 1), ('Euthria cornea', 1), ('Laevicardium crassum', 1), ('Pusillina radiata', 1), ('Raphitoma echinata', 1), ('Rissoa parva', 1), ('Microlipophrys nigriceps', 1), ('Moerella pulchella', 1), ('Myrtea spinifera', 1), ('Loripinus fragilis', 1), ('Striarca lactea', 1), ('Moerella donacina', 1), ('Flexopecten hyalinus', 1), ('Laevicardium oblongum', 1), ('Parvicardium exiguum', 1), ('Glans trapezia', 1), ('Varicorbula gibba', 1), ('Gouldia minima', 1), ('Lajonkairia lajonkairii', 1), ('Gari fervensis', 1), ('Timoclea ovata', 1), ('Abra alba', 1), ('Steromphala albida', 1), ('Tritia incrassata', 1), ('Calliostoma granulatum', 1), ('Patella caerulea', 1), ('Clanculus cruciatus', 1), ('Columbella rustica', 1), ('Aporrhais pespelecani', 1), ('Calliostoma laugieri', 1), ('Bittium latreillii', 1), ('Mitrella scripta', 1), ('Haliotis tuberculata', 1), ('Pisania striata', 1), ('Tritia corniculum', 1), ('Patella ulyssiponensis', 1)) as v(s, r)
where p.nome = 'Bergeggi · Il Canalone' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus vulgaris', 1), ('Diplodus sargus', 1), ('Symphodus tinca', 2), ('Coryphoblennius galerita', 1), ('Arbacia lixula', 1), ('Thalassoma pavo', 1), ('Sarpa salpa', 1), ('Parablennius zvonimiri', 1), ('Oedalechilus labeo', 1), ('Eriphia verrucosa', 1), ('Chromis chromis', 1), ('Chondrosia reniformis', 1), ('Oblada melanura', 1), ('Parablennius pilicornis', 1), ('Palaemon elegans', 1), ('Coris julis', 1), ('Serranus scriba', 1), ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Conus ventricosus', 1), ('Pelagia noctiluca', 2), ('Velella velella', 4), ('Manupecten pesfelis', 1), ('Luria lurida', 1), ('Naria spurca', 1), ('Spicara maena', 1), ('Lepidopleurus cajetanus', 1), ('Gari depressa', 2), ('Coralliophila meyendorffii', 1), ('Jujubinus exasperatus', 1), ('Steromphala varia', 1), ('Callista chione', 2), ('Chama gryphoides', 1), ('Rhyssoplax olivacea', 1), ('Stramonita haemastoma', 1), ('Antalis vulgaris', 2), ('Pitar rudis', 2), ('Venus verrucosa', 2), ('Papillicardium papillosum', 1), ('Cardita calyculata', 1), ('Clausinella fasciata', 1), ('Phorcus richardi', 1), ('Hexaplex trunculus', 1), ('Euthria cornea', 1), ('Laevicardium crassum', 1), ('Pusillina radiata', 1), ('Raphitoma echinata', 1), ('Rissoa parva', 1), ('Microlipophrys nigriceps', 1), ('Moerella pulchella', 1), ('Myrtea spinifera', 1), ('Loripinus fragilis', 1), ('Striarca lactea', 1), ('Moerella donacina', 1), ('Flexopecten hyalinus', 1), ('Laevicardium oblongum', 1), ('Parvicardium exiguum', 1), ('Glans trapezia', 1), ('Varicorbula gibba', 1), ('Gouldia minima', 1), ('Lajonkairia lajonkairii', 1), ('Gari fervensis', 1), ('Timoclea ovata', 1), ('Abra alba', 1), ('Steromphala albida', 1), ('Tritia incrassata', 1), ('Calliostoma granulatum', 1), ('Patella caerulea', 1), ('Clanculus cruciatus', 1), ('Columbella rustica', 1), ('Aporrhais pespelecani', 1), ('Calliostoma laugieri', 1), ('Bittium latreillii', 1), ('Mitrella scripta', 1), ('Haliotis tuberculata', 1), ('Pisania striata', 1), ('Tritia corniculum', 1), ('Patella ulyssiponensis', 1)) as v(s, r)
where p.nome = 'Bergeggi · La Franata' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus vulgaris', 1), ('Diplodus sargus', 1), ('Symphodus tinca', 2), ('Coryphoblennius galerita', 1), ('Arbacia lixula', 1), ('Thalassoma pavo', 1), ('Sarpa salpa', 1), ('Parablennius zvonimiri', 1), ('Oedalechilus labeo', 1), ('Eriphia verrucosa', 1), ('Chromis chromis', 1), ('Chondrosia reniformis', 1), ('Oblada melanura', 1), ('Parablennius pilicornis', 1), ('Palaemon elegans', 1), ('Coris julis', 1), ('Serranus scriba', 1), ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Conus ventricosus', 1), ('Pelagia noctiluca', 2), ('Velella velella', 4), ('Manupecten pesfelis', 1), ('Luria lurida', 1), ('Naria spurca', 1), ('Spicara maena', 1), ('Lepidopleurus cajetanus', 1), ('Gari depressa', 2), ('Coralliophila meyendorffii', 1), ('Jujubinus exasperatus', 1), ('Steromphala varia', 1), ('Callista chione', 2), ('Chama gryphoides', 1), ('Rhyssoplax olivacea', 1), ('Stramonita haemastoma', 1), ('Antalis vulgaris', 2), ('Pitar rudis', 2), ('Venus verrucosa', 2), ('Papillicardium papillosum', 1), ('Cardita calyculata', 1), ('Clausinella fasciata', 1), ('Phorcus richardi', 1), ('Hexaplex trunculus', 1), ('Euthria cornea', 1), ('Laevicardium crassum', 1), ('Pusillina radiata', 1), ('Raphitoma echinata', 1), ('Rissoa parva', 1), ('Microlipophrys nigriceps', 1), ('Moerella pulchella', 1), ('Myrtea spinifera', 1), ('Loripinus fragilis', 1), ('Striarca lactea', 1), ('Moerella donacina', 1), ('Flexopecten hyalinus', 1), ('Laevicardium oblongum', 1), ('Parvicardium exiguum', 1), ('Glans trapezia', 1), ('Varicorbula gibba', 1), ('Gouldia minima', 1), ('Lajonkairia lajonkairii', 1), ('Gari fervensis', 1), ('Timoclea ovata', 1), ('Abra alba', 1), ('Steromphala albida', 1), ('Tritia incrassata', 1), ('Calliostoma granulatum', 1), ('Patella caerulea', 1)) as v(s, r)
where p.nome = 'Bergeggi · Il Pifferaio' and p.regione = 'liguria'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hexaplex trunculus', 1), ('Pachygrapsus marmoratus', 1), ('Rhizostoma pulmo', 3), ('Carybdea marsupialis', 6)) as v(s, r)
where p.nome = 'Secca del Casello' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hexaplex trunculus', 1), ('Pachygrapsus marmoratus', 1)) as v(s, r)
where p.nome = 'Sassi Neri' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hexaplex trunculus', 1)) as v(s, r)
where p.nome = 'Le Due Sorelle' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hexaplex trunculus', 1)) as v(s, r)
where p.nome = 'Relitto del Potho' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hexaplex trunculus', 1), ('Aplysina aerophoba', 1), ('Eriphia verrucosa', 1), ('Actinia mediterranea', 1), ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Secca della Madonna' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hexaplex trunculus', 1), ('Pachygrapsus marmoratus', 1), ('Rhizostoma pulmo', 7), ('Carybdea marsupialis', 15), ('Cotylorhiza tuberculata', 7), ('Fabulina fabula', 1), ('Azorinus chamasolen', 1), ('Scrobicularia cottardii', 1), ('Acanthocardia paucicostata', 1), ('Pitar rudis', 1), ('Bosemprella incarnata', 1), ('Spisula subtruncata', 1), ('Peronidia albicans', 1), ('Polititapes aureus', 1), ('Mactra stultorum', 1), ('Donax trunculus', 1), ('Chamelea gallina', 1), ('Thracia phaseolina', 1), ('Pharus legumen', 1), ('Dosinia lupinus', 1), ('Ensis minor', 1), ('Donax semistriatus', 1), ('Moerella distorta', 1), ('Eulima glabra', 1), ('Epitonium turtonis', 1), ('Dischides politus', 1)) as v(s, r)
where p.nome = 'I Rigoni' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hexaplex trunculus', 1), ('Aplysina aerophoba', 1)) as v(s, r)
where p.nome = 'Secca dell''Ospedale' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hexaplex trunculus', 1)) as v(s, r)
where p.nome = 'Cava Davanzali' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hexaplex trunculus', 1), ('Aplysina aerophoba', 1)) as v(s, r)
where p.nome = 'Scoglio della Vela' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Mytilus galloprovincialis', 1), ('Diodora gibberula', 2), ('Bittium reticulatum', 2), ('Tritia incrassata', 1), ('Jujubinus exasperatus', 2), ('Ocenebra edwardsii', 2), ('Rissoa decorata', 1), ('Alvania discors', 1), ('Clanculus cruciatus', 1), ('Monophorus perversus', 1), ('Alvania cimex', 1), ('Rissoa splendida', 1), ('Diodora italica', 1), ('Alvania cancellata', 1), ('Rissoa guerinii', 1), ('Muricopsis cristata', 1), ('Manzonia crassa', 1), ('Euspira macilenta', 1), ('Calliostoma laugieri', 1), ('Ocinebrina aciculata', 1), ('Emarginula octaviana', 1), ('Alvania lactea', 1), ('Alvania geryonia', 1), ('Rissoina bruguieri', 2), ('Epitonium clathrus', 1), ('Rissoa variabilis', 1), ('Tornus subcarinatus', 1), ('Alvania mamillata', 1), ('Tricolia pullus', 1)) as v(s, r)
where p.nome = 'Il Trave' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hexaplex trunculus', 1), ('Aplysina aerophoba', 1), ('Mytilus galloprovincialis', 1), ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Torre di Portonovo' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Mytilus galloprovincialis', 1), ('Aplysina aerophoba', 1), ('Diodora gibberula', 2), ('Bittium reticulatum', 2), ('Tritia incrassata', 1), ('Jujubinus exasperatus', 2), ('Ocenebra edwardsii', 2), ('Rissoa decorata', 1), ('Alvania discors', 1), ('Clanculus cruciatus', 1), ('Monophorus perversus', 1), ('Alvania cimex', 1), ('Rissoa splendida', 1), ('Diodora italica', 1), ('Alvania cancellata', 1), ('Rissoa guerinii', 1), ('Muricopsis cristata', 1), ('Manzonia crassa', 1), ('Euspira macilenta', 1), ('Calliostoma laugieri', 1), ('Ocinebrina aciculata', 1), ('Emarginula octaviana', 1), ('Alvania lactea', 1), ('Alvania geryonia', 1), ('Rissoina bruguieri', 2), ('Epitonium clathrus', 1), ('Rissoa variabilis', 1), ('Tornus subcarinatus', 1), ('Alvania mamillata', 1), ('Tricolia pullus', 1)) as v(s, r)
where p.nome = 'Secca dei Bianconi' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Raja undulata', 1), ('Carybdea marsupialis', 1)) as v(s, r)
where p.nome = 'Relitto Nicole' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hexaplex trunculus', 1), ('Aplysina aerophoba', 1)) as v(s, r)
where p.nome = 'Relitto delle Fave' and p.regione = 'marche'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Serpula vermicularis', 1), ('Ophiura ophiura', 1), ('Cliona viridis', 1)) as v(s, r)
where p.nome = 'Punta del Diamante' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Serpula vermicularis', 1), ('Ophiura ophiura', 1), ('Cliona viridis', 1)) as v(s, r)
where p.nome = 'Punta del Vuccolo' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Rhizostoma pulmo', 1), ('Chrysaora hysoscella', 1), ('Serpula vermicularis', 1), ('Ophiura ophiura', 2), ('Amphiura chiajei', 1), ('Cliona viridis', 1)) as v(s, r)
where p.nome = 'Secca di Cala degli Inglesi' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1)) as v(s, r)
where p.nome = 'Cala dei Benedettini' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Serpula vermicularis', 1), ('Ophiura ophiura', 1), ('Cliona viridis', 1)) as v(s, r)
where p.nome = 'Grotta delle Rondinelle' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Serpula vermicularis', 1), ('Ophiura ophiura', 2), ('Cliona viridis', 1)) as v(s, r)
where p.nome = 'Punta della Provvidenza' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Arbacia lixula', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Serpula vermicularis', 1), ('Ophiura ophiura', 1), ('Cliona viridis', 1)) as v(s, r)
where p.nome = 'Punta del Diavolo' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Serpula vermicularis', 1), ('Ophiura ophiura', 1), ('Cliona viridis', 1)) as v(s, r)
where p.nome = 'Relitto delle Tre Seghe' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Serpula vermicularis', 1), ('Ophiura ophiura', 1), ('Cliona viridis', 1)) as v(s, r)
where p.nome = 'Cala di Zio Cesare' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1)) as v(s, r)
where p.nome = 'Grotta delle Viole' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Serpula vermicularis', 1), ('Ophiura ophiura', 1), ('Cliona viridis', 1)) as v(s, r)
where p.nome = 'Cala delle Roselle' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1)) as v(s, r)
where p.nome = 'Grotta del Sale' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1)) as v(s, r)
where p.nome = 'Scoglio dell''Elefante' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1)) as v(s, r)
where p.nome = 'Punta Matano' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Rhizostoma pulmo', 1), ('Chrysaora hysoscella', 1), ('Serpula vermicularis', 1), ('Ophiura ophiura', 2), ('Amphiura chiajei', 1), ('Cliona viridis', 1)) as v(s, r)
where p.nome = 'Il Lombardo' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Palaemon elegans', 1)) as v(s, r)
where p.nome = 'Cala dei Turchi' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Palaemon elegans', 1), ('Arbacia lixula', 1)) as v(s, r)
where p.nome = 'Punta dello Straccione' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Palaemon elegans', 1)) as v(s, r)
where p.nome = 'Cala del Caffè' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Palaemon elegans', 1)) as v(s, r)
where p.nome = 'Grosso di Capraia' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Palaemon elegans', 1)) as v(s, r)
where p.nome = 'Punta Romito' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Palaemon elegans', 1)) as v(s, r)
where p.nome = 'Il Grottone' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Amphiura chiajei', 1), ('Ophiura ophiura', 1)) as v(s, r)
where p.nome = 'Secca di Punta Secca' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Palaemon elegans', 1)) as v(s, r)
where p.nome = 'Galea turca' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Palaemon elegans', 1)) as v(s, r)
where p.nome = 'Punta Santa Maria' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1)) as v(s, r)
where p.nome = 'Secca del Cretaccio' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Actinia mediterranea', 1), ('Palaemon elegans', 1), ('Arbacia lixula', 1)) as v(s, r)
where p.nome = 'Scoglio La Vecchia' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Palaemon elegans', 1), ('Arbacia lixula', 1)) as v(s, r)
where p.nome = 'Relitto del Rame' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Palaemon elegans', 1)) as v(s, r)
where p.nome = 'Torrione dei Cavalieri' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Carybdea marsupialis', 1), ('Rhizostoma pulmo', 8), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Kenmar' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhizostoma pulmo', 1), ('Paracerceis sculpta', 1), ('Styela plicata', 1), ('Varicorbula gibba', 1), ('Spondylus gaederopus', 1)) as v(s, r)
where p.nome = 'Cargo americano di Bari' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Aereo di Casalabate' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Euterpina acutifrons', 3), ('Creseis acicula', 3), ('Salpa maxima', 1), ('Thalia democratica', 1), ('Evadne spinifera', 2), ('Salpa fusiformis', 1), ('Pseudevadne tergestina', 1)) as v(s, r)
where p.nome = 'Incrociatore Attilio Deffenu' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Eunice roussaei', 4), ('Columbella rustica', 2), ('Leocrates claparedii', 1), ('Bonellia viridis', 1), ('Spirobranchus triqueter', 2), ('Serpula vermicularis', 1), ('Leodice torquata', 2), ('Spiraserpula massiliensis', 1), ('Euphrosine foliosa', 1), ('Filograna implexa', 2), ('Janua heterostropha', 2), ('Porpita porpita', 1), ('Cotylorhiza tuberculata', 1), ('Spirobranchus lamarcki', 1), ('Pelagia noctiluca', 1), ('Hydroides pseudouncinata', 3), ('Serpula concharum', 1), ('Berthella aurantiaca', 1), ('Volvarina mitrella', 1), ('Mangelia multilineolata', 1), ('Cumia intertexta', 1), ('Rhyssoplax olivacea', 1), ('Talochlamys multistriata', 1), ('Alvania pagodula', 1), ('Idaliadoris neapolitana', 1), ('Papillicardium papillosum', 1), ('Haliotis tuberculata', 1), ('Calliostoma zizyphinum', 1), ('Barbatia barbata', 1), ('Jujubinus striatus', 1), ('Pusillina philippi', 1), ('Pusillina radiata', 1), ('Arca noae', 1), ('Ocinebrina aciculata', 1), ('Homalopoma sanguineum', 1), ('Mangelia unifasciata', 1), ('Bittium reticulatum', 1), ('Ctena decussata', 1), ('Vitreolina philippi', 1), ('Capulus ungaricus', 1), ('Tricolia pullus', 1), ('Alvania cimex', 1), ('Modiolus barbatus', 1), ('Hexaplex trunculus', 1), ('Cardita calyculata', 1), ('Gibbula turbinoides', 1), ('Spisula subtruncata', 1), ('Kellia suborbicularis', 1), ('Musculus subpictus', 1), ('Crisilla semistriata', 1), ('Jujubinus gravinae', 1), ('Cerithiopsis tubercularis', 1), ('Peltodoris atromaculata', 1), ('Alvania discors', 1), ('Alvania cancellata', 1), ('Rissoa guerinii', 1), ('Glans trapezia', 1), ('Tritia incrassata', 1), ('Jujubinus exasperatus', 1), ('Clanculus corallinus', 1), ('Muricopsis cristata', 1), ('Emarginula octaviana', 1), ('Marshallora adversa', 1), ('Ocenebra edwardsii', 1), ('Clanculus cruciatus', 1), ('Manzonia crassa', 1), ('Acanthochitona fascicularis', 1), ('Aplus scacchianus', 1), ('Scissurella costata', 1), ('Bittium latreillii', 1), ('Luria lurida', 1), ('Coralliophila meyendorffii', 1), ('Irus irus', 1), ('Limaria hians', 1), ('Euthria cornea', 1), ('Musculus costulatus', 1), ('Rocellaria dubia', 1), ('Lepidochitona furtiva', 1), ('Pseudochama gryphina', 1), ('Williamia gussoni', 1), ('Calliostoma laugieri', 1), ('Callochiton septemvalvis', 1), ('Chama gryphoides', 1), ('Phyllidia flava', 1), ('Rissoina bruguieri', 1), ('Vermetus granulatus', 1), ('Striarca lactea', 1), ('Diodora gibberula', 1), ('Mytilus galloprovincialis', 1), ('Lima lima', 1), ('Haminoea hydatis', 1), ('Gibberula miliaria', 1), ('Pleurobranchus membranaceus', 1), ('Galeomma turtoni', 1), ('Metaxia metaxa', 1), ('Enginella leucozona', 1), ('Leufroyia leufroyi', 1), ('Lithophaga lithophaga', 1), ('Alvania lineata', 1), ('Odostomella doliolum', 1), ('Cyrillia linearis', 1), ('Notocochlis dillwynii', 1), ('Emarginula huzardii', 1), ('Gouldia minima', 1), ('Polyophthalmus pictus', 1), ('Dodecaceria concharum', 1), ('Dorvillea rubrovittata', 1), ('Lepidonotus clava', 1), ('Sabellaria alveolata', 1), ('Branchiomma bombyx', 1), ('Lysidice unicornis', 1), ('Hypsicomus stichophthalmos', 1), ('Platynereis dumerilii', 1), ('Hydroides elegans', 1), ('Pontogenia chrysocoma', 1), ('Hermodice carunculata', 1)) as v(s, r)
where p.nome = 'Secca di Missipezza' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Eunice roussaei', 3), ('Columbella rustica', 8), ('Leocrates claparedii', 1), ('Bonellia viridis', 1), ('Spirobranchus triqueter', 1), ('Serpula vermicularis', 1), ('Leodice torquata', 1), ('Spiraserpula massiliensis', 1), ('Euphrosine foliosa', 1), ('Filograna implexa', 1), ('Janua heterostropha', 1), ('Porpita porpita', 1), ('Cotylorhiza tuberculata', 1), ('Spirobranchus lamarcki', 1), ('Pelagia noctiluca', 1), ('Rocellaria dubia', 4), ('Manzonia crassa', 2), ('Diodora gibberula', 3), ('Striarca lactea', 2), ('Eriphia verrucosa', 6), ('Lysidice unicornis', 2), ('Alvania discors', 1), ('Cardita calyculata', 2), ('Platynereis dumerilii', 4), ('Ircinia variabilis', 1), ('Alvania cimex', 4), ('Jujubinus exasperatus', 1), ('Cliona viridis', 6), ('Musculus costulatus', 3), ('Bittium latreillii', 3), ('Gibbula turbinoides', 1), ('Dendropoma cristatum', 1), ('Phorcus turbinatus', 1), ('Chama gryphoides', 1), ('Alvania lineata', 1)) as v(s, r)
where p.nome = 'Punta Facò' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pereionotus testudo', 1), ('Gammarella fucicola', 5), ('Hermodice carunculata', 4)) as v(s, r)
where p.nome = 'Capo d''Otranto' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Eurythoe complanata', 1), ('Stramonita haemastoma', 1), ('Scorpaena maderensis', 1), ('Hexaplex trunculus', 2), ('Hermodice carunculata', 6), ('Muraena helena', 2), ('Parablennius gattorugine', 1), ('Serranus scriba', 1), ('Bothus podas', 1), ('Sarpa salpa', 3), ('Diplodus puntazzo', 1), ('Thalassoma pavo', 2), ('Chromis chromis', 2), ('Mullus surmuletus', 2), ('Diplodus vulgaris', 1), ('Diplodus sargus', 2), ('Pagurus anachoretus', 2), ('Dardanus calidus', 1), ('Symphodus ocellatus', 1), ('Boops boops', 1), ('Symphodus cinereus', 1), ('Gobius xanthocephalus', 1), ('Coris julis', 3), ('Parablennius pilicornis', 1), ('Symphodus tinca', 1), ('Salpa maxima', 1), ('Pelagia noctiluca', 1), ('Platynereis dumerilii', 1), ('Felimare picta', 1), ('Monophorus perversus', 1), ('Volvarina mitrella', 1), ('Flexopecten hyalinus', 1), ('Talochlamys multistriata', 1), ('Bittium reticulatum', 1), ('Jujubinus striatus', 1), ('Gibbula ardens', 1), ('Homalopoma sanguineum', 1), ('Emarginula octaviana', 1), ('Bolma rugosa', 1), ('Haedropleura septangularis', 1), ('Mangelia unifasciata', 1), ('Alvania cimex', 1), ('Clanculus corallinus', 1), ('Alvania cancellata', 1), ('Bonellia viridis', 1)) as v(s, r)
where p.nome = 'Porto Badisco' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hermodice carunculata', 3), ('Bonellia viridis', 1)) as v(s, r)
where p.nome = 'Torre Sant''Emiliano' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Polyophthalmus pictus', 1), ('Serpula vermicularis', 1), ('Dorvillea rubrovittata', 4), ('Hermodice carunculata', 2), ('Chromis chromis', 1), ('Thalassoma pavo', 1), ('Serranus scriba', 1), ('Sarpa salpa', 1), ('Symphodus tinca', 1), ('Oedalechilus labeo', 1), ('Cotylorhiza tuberculata', 2), ('Rhizostoma pulmo', 1), ('Higginsia ciccaresei', 2)) as v(s, r)
where p.nome = 'Sentiero Blu' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Eriphia verrucosa', 1), ('Xaiva biguttata', 1), ('Spirobranchus triqueter', 1), ('Hermodice carunculata', 2), ('Cotylorhiza tuberculata', 1), ('Petrobiona massiliana', 1)) as v(s, r)
where p.nome = 'Grotta del Drago' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hermodice carunculata', 2), ('Cotylorhiza tuberculata', 1), ('Petrobiona massiliana', 1)) as v(s, r)
where p.nome = 'Grotta delle Tre Porte' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Eriphia verrucosa', 1), ('Xaiva biguttata', 1), ('Cotylorhiza tuberculata', 1), ('Hermodice carunculata', 1), ('Tritia incrassata', 1), ('Rissoina bruguieri', 1), ('Bolma rugosa', 1), ('Haedropleura septangularis', 1), ('Gibbula ardens', 1), ('Moerella donacina', 1), ('Mangelia unifasciata', 1), ('Cumia intertexta', 1), ('Papillicardium papillosum', 1), ('Gibberula miliaria', 1), ('Alvania cancellata', 1), ('Talochlamys multistriata', 1), ('Clanculus corallinus', 1), ('Arcopella balaustina', 1), ('Arca noae', 1), ('Nucula nucleus', 1), ('Alvania geryonia', 1), ('Clanculus cruciatus', 1), ('Manupecten pesfelis', 1), ('Glans trapezia', 1), ('Tenagodus obtusus', 1), ('Jujubinus striatus', 1), ('Venus verrucosa', 1), ('Emarginula sicula', 1), ('Striarca lactea', 1), ('Barbatia barbata', 1), ('Alvania cimex', 1), ('Lithophaga lithophaga', 1), ('Emarginula octaviana', 1), ('Cardita calyculata', 1), ('Muricopsis cristata', 1), ('Volvarina mitrella', 1), ('Calliostoma laugieri', 1), ('Tectura virginea', 1), ('Jujubinus exasperatus', 1), ('Diodora graeca', 1), ('Emarginula huzardii', 1), ('Azorinus chamasolen', 1), ('Lima lima', 1), ('Homalopoma sanguineum', 1), ('Glycymeris glycymeris', 1), ('Flexopecten hyalinus', 1), ('Gibbula fanulum', 1), ('Tricolia speciosa', 1), ('Monophorus perversus', 1), ('Clanculus jussieui', 1), ('Bittium reticulatum', 1), ('Petrobiona massiliana', 1)) as v(s, r)
where p.nome = 'Punta Meliso' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Eriphia verrucosa', 1), ('Xaiva biguttata', 1), ('Hermodice carunculata', 1)) as v(s, r)
where p.nome = 'Punta Terradico' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 4), ('Salpa maxima', 1), ('Hermodice carunculata', 1)) as v(s, r)
where p.nome = 'Grotta della Cattedrale' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 6), ('Salpa maxima', 2), ('Spirobranchus triqueter', 2), ('Rhizostoma pulmo', 1), ('Serpula concharum', 1), ('Hydroides pseudouncinata', 1), ('Muricopsis cristata', 1), ('Barbatia barbata', 1), ('Talochlamys multistriata', 1), ('Manupecten pesfelis', 1), ('Galeodea echinophora', 1), ('Luria lurida', 1), ('Aplus dorbignyi', 1), ('Lima lima', 1), ('Haliotis tuberculata', 1), ('Gibbula fanulum', 1), ('Clanculus corallinus', 1), ('Homalopoma sanguineum', 1), ('Lithophaga lithophaga', 1), ('Clanculus cruciatus', 1), ('Euthria cornea', 1), ('Sabellaria spinulosa', 1), ('Sabella spallanzanii', 1), ('Filograna implexa', 1), ('Janua heterostropha', 1)) as v(s, r)
where p.nome = 'Galeone delle Novaglie' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 4), ('Salpa maxima', 2), ('Spirobranchus triqueter', 2), ('Serpula concharum', 1), ('Hydroides pseudouncinata', 1), ('Sabellaria spinulosa', 1), ('Sabella spallanzanii', 1), ('Filograna implexa', 1), ('Janua heterostropha', 1)) as v(s, r)
where p.nome = 'Grotta Grande del Ciolo' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Dorvillea rubrovittata', 2), ('Hermodice carunculata', 1), ('Pelagia noctiluca', 2)) as v(s, r)
where p.nome = 'Relitto Lira' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Barbatia barbata', 2), ('Sabella spallanzanii', 1), ('Polyophthalmus pictus', 1), ('Serpula vermicularis', 1), ('Boops boops', 1), ('Pagellus bogaraveo', 1), ('Cotylorhiza tuberculata', 7), ('Epinephelus aeneus', 4), ('Hermodice carunculata', 1), ('Pelagia noctiluca', 5), ('Salpa maxima', 1), ('Emarginula octaviana', 1), ('Diodora gibberula', 1), ('Euthria cornea', 1), ('Pseudofusus rostratus', 1), ('Aptyxis syracusana', 1), ('Venus verrucosa', 1), ('Glans trapezia', 1), ('Antalis vulgaris', 1), ('Musculus costulatus', 1), ('Talochlamys multistriata', 1), ('Melarhaphe neritoides', 1), ('Mimachlamys varia', 1), ('Cardites antiquatus', 1)) as v(s, r)
where p.nome = 'Peschereccio Frangi' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 1), ('Venus verrucosa', 1), ('Glans trapezia', 1), ('Barbatia barbata', 1), ('Antalis vulgaris', 1), ('Musculus costulatus', 1)) as v(s, r)
where p.nome = 'Peschereccio d''altura di Gallipoli' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pinctada radiata', 1), ('Hermodice carunculata', 3), ('Papillicardium papillosum', 1), ('Bittium reticulatum', 1), ('Ischnochiton rissoi', 1), ('Skeneopsis planorbis', 1), ('Emarginula octaviana', 1), ('Rissoa similis', 1), ('Arca noae', 1), ('Bulla striata', 1), ('Mitrella scripta', 1), ('Aplysia punctata', 1), ('Gibberula philippii', 1), ('Glans trapezia', 1), ('Tricolia tenuis', 1), ('Aplus scacchianus', 1), ('Rissoa variabilis', 1), ('Rhyssoplax olivacea', 1), ('Alvania pagodula', 1), ('Gregariella petagnae', 1), ('Columbella rustica', 1), ('Vitreolina philippi', 1), ('Barleeia unifasciata', 1), ('Pusillina philippi', 1), ('Parvicardium scriptum', 1), ('Setia turriculata', 1), ('Ocinebrina aciculata', 1), ('Pseudomangelia vauquelini', 1), ('Monophorus perversus', 1), ('Eulimella acicula', 1), ('Hexaplex trunculus', 1), ('Haliotis tuberculata', 1), ('Vermetus triquetrus', 1), ('Galeomma turtoni', 1), ('Lepidopleurus cajetanus', 1), ('Berthella aurantiaca', 1), ('Muricopsis cristata', 1), ('Scissurella costata', 1), ('Barbatia barbata', 1), ('Mytilaster minimus', 1), ('Euthria cornea', 1), ('Jujubinus striatus', 1), ('Musculus costulatus', 1), ('Patella ulyssiponensis', 1), ('Philine catena', 1), ('Modiolus barbatus', 1), ('Alvania cimex', 1), ('Crisilla semistriata', 1), ('Steromphala racketti', 1), ('Megastomia conoidea', 1), ('Limaria tuberculata', 1), ('Diodora gibberula', 1), ('Rissoa violacea', 1), ('Ruditapes decussatus', 1), ('Rocellaria dubia', 1), ('Rissoina bruguieri', 1), ('Ocenebra edwardsii', 1), ('Gibbula turbinoides', 1), ('Odostomella doliolum', 1), ('Tarantinaea lignaria', 1), ('Alvania cancellata', 1), ('Steromphala umbilicaris', 1), ('Cardita calyculata', 1), ('Marshallora adversa', 1), ('Lucinella divaricata', 1), ('Fossarus ambiguus', 1), ('Pisania striata', 1), ('Raphitoma echinata', 1), ('Caecum trachea', 1), ('Limaria hians', 1), ('Chama gryphoides', 1), ('Acanthochitona crinita', 1), ('Ctena decussata', 1), ('Cerithiopsis tubercularis', 1), ('Steromphala divaricata', 1), ('Mytilus galloprovincialis', 1), ('Gyroscala commutata', 1), ('Raphitoma horrida', 1), ('Jujubinus exasperatus', 1), ('Lithophaga lithophaga', 1), ('Striarca lactea', 1), ('Alvania lineata', 1), ('Tritia incrassata', 1), ('Conus ventricosus', 1), ('Acanthochitona fascicularis', 1), ('Cyrillia linearis', 1), ('Callochiton septemvalvis', 1), ('Coralliophila meyendorffii', 1), ('Smaragdia viridis', 1), ('Irus irus', 1), ('Anomia ephippium', 1), ('Camachoaglaja africana', 1), ('Rissoa guerinii', 1), ('Thylacodes arenarius', 1), ('Alvania lactea', 1), ('Calliostoma laugieri', 1), ('Ondina warreni', 1), ('Bittium latreillii', 1), ('Manzonia crassa', 1), ('Dendropoma cristatum', 1), ('Lajonkairia lajonkairii', 1), ('Enginella leucozona', 1), ('Stramonita haemastoma', 1), ('Vermetus granulatus', 1), ('Aplus dorbignyi', 1), ('Spondylus gaederopus', 1), ('Clanculus cruciatus', 1), ('Metaxia metaxa', 1), ('Williamia gussoni', 1), ('Gibberula miliaria', 1)) as v(s, r)
where p.nome = 'Torre Inserraglio' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Hermodice carunculata', 2), ('Cotylorhiza tuberculata', 1)) as v(s, r)
where p.nome = 'Grotta delle Corvine' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Amphiduros fuscescens', 1), ('Bispira viola', 5), ('Sabella pavonina', 1), ('Myxicola infundibulum', 1), ('Polyophthalmus pictus', 3), ('Bispira mariae', 2), ('Sabella discifera', 3), ('Euphrosine foliosa', 1), ('Oxydromus flexuosus', 1), ('Serpula vermicularis', 1), ('Oblada melanura', 1), ('Myriapora truncata', 1), ('Umbraculum umbraculum', 1), ('Cerianthus membranaceus', 1), ('Echinaster sepositus', 2), ('Halocynthia papillosa', 1), ('Holothuria forskali', 1), ('Dardanus calidus', 1), ('Spicara maena', 1), ('Arbacia lixula', 2), ('Protula intestinum', 1), ('Holothuria tubulosa', 1), ('Arca noae', 1), ('Sarcotragus spinosulus', 1), ('Serranus cabrilla', 1), ('Chondrosia reniformis', 1), ('Diplodus annularis', 1), ('Scalarispongia scalaris', 1), ('Hexaplex trunculus', 1), ('Hermodice carunculata', 7), ('Diplodus vulgaris', 1), ('Coris julis', 1), ('Diplodus sargus', 2), ('Sarpa salpa', 2), ('Thalassoma pavo', 1), ('Cotylorhiza tuberculata', 3), ('Mnemiopsis leidyi', 1), ('Platynereis dumerilii', 9), ('Diodora gibberula', 1), ('Emarginula adriatica', 1), ('Emarginula huzardii', 1), ('Sabella spallanzanii', 1), ('Branchiomma luctuosum', 1)) as v(s, r)
where p.nome = 'Secca delle Spugne' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Echinaster sepositus', 1), ('Bispira mariae', 1), ('Halocynthia papillosa', 1), ('Hermodice carunculata', 7), ('Diplodus vulgaris', 1), ('Coris julis', 1), ('Diplodus sargus', 2), ('Arbacia lixula', 1), ('Sarpa salpa', 2), ('Thalassoma pavo', 1), ('Cotylorhiza tuberculata', 2)) as v(s, r)
where p.nome = 'Punta Lea' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Raja asterias', 1), ('Hermodice carunculata', 1), ('Diodora gibberula', 1)) as v(s, r)
where p.nome = 'Secca di Torre Lapillo' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Raja asterias', 1), ('Hermodice carunculata', 1), ('Rhizostoma pulmo', 1), ('Diodora gibberula', 1), ('Diodora graeca', 1), ('Alvania discors', 1), ('Alvania lineata', 1), ('Muricopsis cristata', 1), ('Steromphala albida', 1), ('Bornia sebetia', 1), ('Steromphala umbilicaris', 1), ('Alvania lactea', 1), ('Ocinebrina aciculata', 1), ('Cardita calyculata', 1), ('Bulla striata', 1), ('Monophorus perversus', 1), ('Antalis vulgaris', 1), ('Episcomitra cornicula', 1), ('Clanculus cruciatus', 1), ('Mangelia multilineolata', 1), ('Truncatella subcylindrica', 1), ('Pseudomangelia vauquelini', 1), ('Steromphala adansonii', 1), ('Ctena decussata', 1), ('Aplus scacchianus', 1), ('Alvania cimex', 1), ('Bittium reticulatum', 1), ('Tornus subcarinatus', 1), ('Aplus dorbignyi', 1), ('Clanculus jussieui', 1)) as v(s, r)
where p.nome = 'Colonne di Torre Chianca' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sepia officinalis', 1), ('Chromis chromis', 1), ('Octopus vulgaris', 1), ('Gobius fallax', 1), ('Axinella polypoides', 1)) as v(s, r)
where p.nome = 'Relitto Penelope' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Branchiomma bombyx', 1), ('Branchiomma luctuosum', 3), ('Sabella spallanzanii', 3), ('Branchiomma bairdi', 1)) as v(s, r)
where p.nome = 'Cargo turco di Torre Canne' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hermodice carunculata', 2), ('Aequorea forskalea', 1), ('Cotylorhiza tuberculata', 1), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Relitto Tevfik Kaptan' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Distaplia bermudensis', 1), ('Limaria tuberculata', 1), ('Jujubinus striatus', 1), ('Gibbula ardens', 2), ('Tritia corniculum', 1), ('Clanculus cruciatus', 1), ('Columbella rustica', 1), ('Tritia mutabilis', 1), ('Tritia reticulata', 1), ('Steromphala adansonii', 1), ('Phorcus richardi', 1), ('Coralliophila meyendorffii', 1), ('Calliostoma laugieri', 1), ('Clanculus jussieui', 1), ('Tritia incrassata', 1), ('Steromphala racketti', 2), ('Mitrella scripta', 1), ('Phorcus turbinatus', 1), ('Clanculus corallinus', 1), ('Calliostoma zizyphinum', 1), ('Pseudofusus pulchellus', 1), ('Tritia neritea', 1), ('Steromphala umbilicaris', 1), ('Gibbula fanulum', 1), ('Steromphala varia', 1), ('Gibbula philberti', 2), ('Steromphala divaricata', 1), ('Tarantinaea lignaria', 1), ('Aptyxis syracusana', 1), ('Jujubinus exasperatus', 1), ('Phorcus articulatus', 1), ('Anomia ephippium', 1), ('Crepidula unguiformis', 1), ('Chauvetia brunnea', 1), ('Epitonium clathratulum', 1), ('Diodora graeca', 1), ('Bulla striata', 1), ('Emarginula sicula', 1), ('Bolma rugosa', 1), ('Patella caerulea', 1), ('Episcomitra zonata', 1), ('Ostrea stentina', 2), ('Patella rustica', 1), ('Monophorus perversus', 1), ('Polititapes aureus', 1), ('Bittium reticulatum', 1), ('Capulus ungaricus', 1), ('Monoplex corrugatus', 1), ('Gari depressa', 1), ('Semicassis saburon', 1), ('Haliotis tuberculata', 1), ('Aporrhais pespelecani', 1), ('Janthina pallida', 1), ('Tricolia pullus', 1), ('Myosotella myosotis', 1), ('Neopycnodonte cochlear', 1), ('Pisania striata', 1), ('Galeodea rugosa', 1), ('Magallana gigas', 1), ('Rapana venosa', 1), ('Ensis ensis', 1), ('Diodora gibberula', 1), ('Antalis dentalis', 1), ('Charonia lampas', 1), ('Turritella turbona', 1), ('Pseudomangelia vauquelini', 1), ('Ensis minor', 1), ('Tricolia speciosa', 1), ('Hexaplex trunculus', 1), ('Umbraculum umbraculum', 1), ('Ocenebra edwardsii', 1), ('Antalis inaequicostata', 1), ('Galeodea echinophora', 1), ('Naticarius hebraeus', 1), ('Haedropleura septangularis', 1), ('Cumia intertexta', 1), ('Pseudochama gryphina', 1), ('Homalopoma sanguineum', 1), ('Conus ventricosus', 1), ('Ocinebrina aciculata', 1), ('Mangelia unifasciata', 1), ('Euspira nitida', 1), ('Aporrhais serresiana', 1), ('Venerupis corrugata', 2), ('Bolinus brandaris', 1), ('Azorinus chamasolen', 1), ('Oxynoe olivacea', 1), ('Turritellinella tricarinata', 1), ('Gibbula magus', 1), ('Lepidochitona cinerea', 1), ('Volvarina mitrella', 1), ('Gibberula miliaria', 1), ('Bela nebula', 1), ('Spondylus gaederopus', 1), ('Luria lurida', 1), ('Monoplex parthenopeus', 1), ('Raphitoma echinata', 1), ('Aplus scacchianus', 1), ('Euspira guilleminii', 1), ('Enginella leucozona', 1), ('Limaria hians', 1), ('Akera bullata', 1), ('Epitonium turtonis', 1), ('Patella ulyssiponensis', 1), ('Notocochlis dillwynii', 1), ('Diodora italica', 1), ('Stramonita haemastoma', 1), ('Calyptraea chinensis', 1), ('Neverita josephinia', 1), ('Steromphala albida', 1), ('Ostrea edulis', 1), ('Euthria cornea', 1), ('Antalis vulgaris', 1), ('Rhyssoplax olivacea', 1), ('Acteon tornatilis', 2), ('Gibbula turbinoides', 1), ('Naticarius stercusmuscarum', 1), ('Argonauta argo', 1), ('Lima lima', 1), ('Irus irus', 1), ('Muricopsis cristata', 1), ('Smaragdia viridis', 1), ('Typhinellus labiatus', 1), ('Talochlamys multistriata', 1), ('Ctena decussata', 1), ('Alvania cimex', 1), ('Dosinia lupinus', 1), ('Manupecten pesfelis', 1), ('Loripinus fragilis', 1), ('Cerastoderma glaucum', 1), ('Papillicardium papillosum', 1), ('Alvania discors', 1), ('Cardites antiquatus', 1), ('Scrobicularia cottardii', 1), ('Retusa truncatula', 1), ('Peronaea planata', 1), ('Moerella donacina', 1), ('Pusillina radiata', 1), ('Pecten jacobaeus', 1), ('Alvania lactea', 1), ('Pteria hirundo', 1), ('Bosemprella incarnata', 1), ('Chamelea gallina', 1), ('Callista chione', 1), ('Mytilus galloprovincialis', 1), ('Loripes orbiculatus', 1), ('Striarca lactea', 1), ('Mytilaster minimus', 1), ('Thylacodes arenarius', 1), ('Modiolus barbatus', 1), ('Nucula nucleus', 1), ('Trimusculus mammillaris', 1), ('Williamia gussoni', 1), ('Flexopecten glaber', 2), ('Donax trunculus', 1), ('Pinna nobilis', 1), ('Vermetus triquetrus', 1), ('Acanthocardia aculeata', 1), ('Moerella pulchella', 1), ('Lembulus pella', 1), ('Glycymeris bimaculata', 1), ('Glans trapezia', 1), ('Acanthocardia paucicostata', 1), ('Vermetus granulatus', 1), ('Omalogyra atomus', 1), ('Arcopella balaustina', 1), ('Macomangulus tenuis', 1), ('Rissoa parva', 1), ('Dendropoma cristatum', 1), ('Trivia arctica', 1), ('Cardita calyculata', 1), ('Venus verrucosa', 1), ('Laevicardium oblongum', 1), ('Donax variegatus', 1), ('Flexopecten hyalinus', 1), ('Melarhaphe neritoides', 1), ('Barbatia barbata', 1), ('Ringicula conformis', 1), ('Truncatella subcylindrica', 1), ('Barnea candida', 1), ('Rissoa ventricosa', 1), ('Lithophaga lithophaga', 1), ('Rissoa similis', 1), ('Musculus subpictus', 1), ('Glycymeris glycymeris', 1), ('Acanthochitona fascicularis', 1), ('Arca noae', 1), ('Lentidium mediterraneum', 1), ('Mactra stultorum', 1), ('Scrobicularia plana', 1), ('Gouldia minima', 1), ('Spisula subtruncata', 1), ('Mimachlamys varia', 1), ('Fossarus ambiguus', 1), ('Musculus costulatus', 1), ('Tonna galea', 1), ('Acanthocardia tuberculata', 1)) as v(s, r)
where p.nome = 'Relitto di Mar Grande' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sepia officinalis', 1), ('Chromis chromis', 1), ('Octopus vulgaris', 1), ('Gobius fallax', 1), ('Axinella polypoides', 1)) as v(s, r)
where p.nome = 'Torre Incina' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Branchiomma bombyx', 1), ('Branchiomma luctuosum', 3), ('Sabella spallanzanii', 3), ('Branchiomma bairdi', 1)) as v(s, r)
where p.nome = 'Relitto Islamoglu' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 5), ('Emarginula octaviana', 1), ('Diodora gibberula', 1), ('Venus verrucosa', 1), ('Glans trapezia', 1), ('Barbatia barbata', 1), ('Antalis vulgaris', 1), ('Musculus costulatus', 1), ('Melarhaphe neritoides', 1), ('Mimachlamys varia', 1), ('Cardites antiquatus', 1)) as v(s, r)
where p.nome = 'Relitto Junkers 88' and p.regione = 'puglia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Semicassis undulata', 1), ('Flabellina affinis', 1), ('Bosellia mimetica', 1)) as v(s, r)
where p.nome = 'Tegghja Liscia' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Parupeneus forsskali', 20), ('Thalassoma pavo', 20), ('Serranus cabrilla', 20), ('Pempheris rhomboidea', 20), ('Torquigener flavimaculosus', 20), ('Epinephelus marginatus', 20), ('Siganus luridus', 20), ('Siganus rivulatus', 20), ('Sarpa salpa', 20), ('Serranus scriba', 20), ('Stephanolepis diaspros', 20), ('Coris julis', 20), ('Sparisoma cretense', 20), ('Fistularia commersonii', 20), ('Pterois miles', 20), ('Pseudoprotella phasma', 3), ('Phtisica marina', 3), ('Gammarella fucicola', 2)) as v(s, r)
where p.nome = 'Relitto Omega' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Dardanus calidus', 1), ('Actinia equina', 1)) as v(s, r)
where p.nome = 'Secca di Punta Arresto' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Semicassis undulata', 1), ('Flabellina affinis', 1), ('Bosellia mimetica', 1)) as v(s, r)
where p.nome = 'Occhio di Dio' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus vulgaris', 15), ('Symphodus roissali', 2), ('Diplodus sargus', 16), ('Mullus surmuletus', 3), ('Thalassoma pavo', 13), ('Sparisoma cretense', 2), ('Trachinotus ovatus', 1), ('Sparus aurata', 1), ('Muraena helena', 1), ('Sarpa salpa', 8), ('Oblada melanura', 20), ('Coris julis', 18), ('Serranus scriba', 6), ('Symphodus tinca', 4), ('Pachygrapsus transversus', 1), ('Chromis chromis', 1)) as v(s, r)
where p.nome = 'Relitto Egle' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sarpa salpa', 5), ('Thalassoma pavo', 11), ('Oblada melanura', 18), ('Diplodus sargus', 14), ('Coris julis', 18), ('Serranus scriba', 4), ('Mullus surmuletus', 2), ('Symphodus tinca', 4), ('Diplodus vulgaris', 14), ('Pachygrapsus transversus', 1), ('Symphodus roissali', 1), ('Chromis chromis', 1)) as v(s, r)
where p.nome = 'Parete delle gorgonie (Carbonara)' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus vulgaris', 15), ('Symphodus roissali', 2), ('Diplodus sargus', 16), ('Mullus surmuletus', 3), ('Thalassoma pavo', 13), ('Sparisoma cretense', 2), ('Trachinotus ovatus', 1), ('Sparus aurata', 1), ('Muraena helena', 1), ('Sarpa salpa', 8), ('Oblada melanura', 20), ('Coris julis', 18), ('Serranus scriba', 6), ('Symphodus tinca', 4), ('Pachygrapsus transversus', 1), ('Chromis chromis', 1)) as v(s, r)
where p.nome = 'Relitto dei Tubi' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus vulgaris', 1), ('Symphodus roissali', 1), ('Diplodus sargus', 1), ('Mullus surmuletus', 1), ('Thalassoma pavo', 2), ('Sparisoma cretense', 2), ('Trachinotus ovatus', 1), ('Sparus aurata', 1), ('Muraena helena', 1), ('Salpa maxima', 1), ('Cotylorhiza tuberculata', 3), ('Aequorea forskalea', 1), ('Pelagia noctiluca', 2), ('Mnemiopsis leidyi', 1)) as v(s, r)
where p.nome = 'Buttiglione' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Mullus surmuletus', 2), ('Diplodus sargus', 5), ('Diplodus vulgaris', 2), ('Serranus scriba', 3), ('Sarpa salpa', 3), ('Oblada melanura', 2), ('Cotylorhiza tuberculata', 1), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Punta Karalis' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Chromis chromis', 1), ('Caranx crysos', 2), ('Thalassoma pavo', 5), ('Sparisoma cretense', 3), ('Sarpa salpa', 2), ('Diplodus vulgaris', 3), ('Diplodus sargus', 2), ('Symphodus tinca', 2), ('Apogon imberbis', 1), ('Coris julis', 2), ('Serranus scriba', 2), ('Sparus aurata', 2), ('Diodora graeca', 1), ('Pseudomangelia vauquelini', 1), ('Bela nebula', 1), ('Rissoa auriscalpium', 1), ('Mitrella scripta', 1), ('Tarantinaea lignaria', 1), ('Haedropleura septangularis', 1), ('Payraudeautia intricata', 1), ('Scissurella costata', 1), ('Gyroscala commutata', 1)) as v(s, r)
where p.nome = 'Isola dei Cavoli' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sarpa salpa', 8), ('Thalassoma pavo', 11), ('Oblada melanura', 20), ('Diplodus sargus', 15), ('Coris julis', 18), ('Serranus scriba', 6), ('Mullus surmuletus', 2), ('Symphodus tinca', 4), ('Diplodus vulgaris', 14), ('Pachygrapsus transversus', 1), ('Symphodus roissali', 1), ('Chromis chromis', 1)) as v(s, r)
where p.nome = 'Secca dei Berni · Le ancore' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Salpa maxima', 1), ('Cotylorhiza tuberculata', 3), ('Aequorea forskalea', 1), ('Pelagia noctiluca', 3), ('Mnemiopsis leidyi', 1), ('Acanthonyx lunulatus', 10), ('Leufroyia leufroyi', 2)) as v(s, r)
where p.nome = 'Scoglio Proci' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Echinaster sepositus', 1), ('Epinephelus costae', 1), ('Percnon gibbesi', 1), ('Diplodus sargus', 1), ('Muraena helena', 1), ('Coris julis', 1), ('Diplodus vulgaris', 1), ('Mullus surmuletus', 1), ('Oblada melanura', 1)) as v(s, r)
where p.nome = 'Secca di Piscadeddus' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Salpa maxima', 1), ('Cotylorhiza tuberculata', 3), ('Aequorea forskalea', 1), ('Pelagia noctiluca', 3), ('Mnemiopsis leidyi', 1), ('Acanthonyx lunulatus', 10), ('Leufroyia leufroyi', 2)) as v(s, r)
where p.nome = 'Punta la Guardia' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Echinaster sepositus', 1), ('Epinephelus costae', 1), ('Percnon gibbesi', 1), ('Diplodus sargus', 1), ('Muraena helena', 1), ('Coris julis', 1), ('Diplodus vulgaris', 1), ('Mullus surmuletus', 1), ('Oblada melanura', 1)) as v(s, r)
where p.nome = 'Secca di Santa Caterina' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Relitto Entella' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Aequorea forskalea', 1)) as v(s, r)
where p.nome = 'Relitto Isonzo' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sardina pilchardus', 1), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Relitto KT-12' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Oblada melanura', 1), ('Symphodus roissali', 1), ('Acanthocardia tuberculata', 1), ('Bothus podas', 1), ('Sparus aurata', 1), ('Serranus scriba', 1), ('Sarcotragus fasciculatus', 1), ('Haliotis tuberculata', 1), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Secca di Spargi' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Muraena helena', 3), ('Epinephelus marginatus', 2), ('Parablennius rouxi', 1), ('Eunicella singularis', 1), ('Galathea strigosa', 1), ('Symphodus roissali', 1), ('Scorpaena notata', 1), ('Lysmata seticaudata', 2), ('Aplysina aerophoba', 1), ('Petrosia ficiformis', 1), ('Phorbas tenacior', 1), ('Crambe crambe', 2), ('Diplodus annularis', 1), ('Symphodus mediterraneus', 1), ('Tripterygion delaisi', 1), ('Myliobatis aquila', 2), ('Apogon imberbis', 2), ('Diplodus vulgaris', 2), ('Paramuricea clavata', 1), ('Clathrina clathrus', 1), ('Thalassoma pavo', 2), ('Eunicella cavolini', 1), ('Serranus cabrilla', 1), ('Diplodus puntazzo', 2), ('Peltodoris atromaculata', 1), ('Coris julis', 2), ('Labrus merula', 1), ('Axinella damicornis', 2), ('Diplodus sargus', 1), ('Phycis phycis', 1), ('Cratena peregrina', 2), ('Parazoanthus axinellae', 2), ('Myriapora truncata', 2), ('Sarpa salpa', 1), ('Sabella pavonina', 1), ('Aiptasia mutabilis', 1), ('Echinaster sepositus', 2), ('Protula tubularia', 1), ('Cribrinopsis crassa', 1), ('Gobius xanthocephalus', 1), ('Pagurus anachoretus', 1), ('Symphodus tinca', 1), ('Eupolymnia nebulosa', 1), ('Chromis chromis', 2), ('Hacelia attenuata', 1), ('Boops boops', 1), ('Serranus scriba', 1), ('Serpula vermicularis', 1), ('Oblada melanura', 1), ('Symphodus cinereus', 1), ('Holothuria tubulosa', 1)) as v(s, r)
where p.nome = 'Scoglio di Spargiotto' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Gobius bucchichi', 1), ('Diplodus vulgaris', 1), ('Labrus merula', 1), ('Parablennius sanguinolentus', 1), ('Gobius cobitis', 1), ('Aplysia fasciata', 1), ('Acanthochitona fascicularis', 1), ('Trivia mediterranea', 1), ('Calyptraea chinensis', 1), ('Haliotis tuberculata', 2), ('Crepidula unguiformis', 1), ('Aplus dorbignyi', 1), ('Hexaplex trunculus', 2), ('Rhyssoplax olivacea', 1), ('Clanculus jussieui', 1), ('Capulus ungaricus', 1), ('Phorcus articulatus', 1), ('Conus ventricosus', 1), ('Anomia ephippium', 1), ('Patella caerulea', 2), ('Bulla striata', 1), ('Diodora italica', 1), ('Naticarius hebraeus', 1)) as v(s, r)
where p.nome = 'Secca di Punta Galera' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Paracentrotus lividus', 1), ('Arbacia lixula', 1)) as v(s, r)
where p.nome = 'Grotta dei Gamberi (Capo Figari)' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Tripterygion delaisi', 1), ('Paracentrotus lividus', 1), ('Arbacia lixula', 1)) as v(s, r)
where p.nome = 'Mamuthone' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Phorcus turbinatus', 1), ('Aequorea forskalea', 1), ('Pelagia noctiluca', 3), ('Cotylorhiza tuberculata', 1), ('Clanculus jussieui', 2), ('Steromphala rarilineata', 1), ('Antalis vulgaris', 1)) as v(s, r)
where p.nome = 'Città delle nacchere' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sepia officinalis', 1), ('Epinephelus marginatus', 1), ('Dentex dentex', 2), ('Palinurus elephas', 1), ('Sphyraena viridensis', 2), ('Muraena helena', 1), ('Diplodus sargus', 2), ('Halocynthia papillosa', 1), ('Thorogobius ephippiatus', 1), ('Dysidea fragilis', 1), ('Parasmittina rouvillei', 1), ('Gobius vittatus', 1), ('Conger conger', 1), ('Myriapora truncata', 2), ('Cliona celata', 1), ('Pachymatisma johnstonia', 2), ('Petrosia ficiformis', 1), ('Paracentrotus lividus', 1), ('Coris julis', 1), ('Echinocardium cordatum', 1), ('Holothuria tubulosa', 2), ('Hoplangia durotrix', 2), ('Centrolabrus melanocercus', 1), ('Edmundsella pedata', 1), ('Sabella spallanzanii', 1), ('Arbacia lixula', 1), ('Parazoanthus axinellae', 2), ('Reteporella mediterranea', 1), ('Scalarispongia scalaris', 1), ('Oblada melanura', 1), ('Chartella tenella', 2), ('Serpula vermicularis', 1), ('Pleraplysilla spinifera', 1), ('Marthasterias glacialis', 1), ('Ircinia variabilis', 1), ('Seriola dumerili', 1), ('Anemonia viridis', 1), ('Trididemnum cereum', 1), ('Dysidea avara', 1), ('Diplastrella bistellata', 1), ('Oscarella lobularis', 1), ('Sciaena umbra', 1), ('Terpios gelatinosus', 1), ('Agelas oroides', 1), ('Chromis chromis', 2), ('Gobius niger', 1), ('Crambe crambe', 1), ('Chondrosia reniformis', 1), ('Peltodoris atromaculata', 1), ('Serranus scriba', 1), ('Crambe tailliezi', 1), ('Haliotis tuberculata', 1), ('Hexadella racovitzai', 1), ('Clavularia crassa', 1), ('Lithophaga lithophaga', 1)) as v(s, r)
where p.nome = 'Grotta di Nereo' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sepia officinalis', 1), ('Epinephelus marginatus', 1), ('Dentex dentex', 2), ('Palinurus elephas', 1), ('Sphyraena viridensis', 2), ('Muraena helena', 1), ('Diplodus sargus', 2), ('Halocynthia papillosa', 1), ('Thorogobius ephippiatus', 1), ('Dysidea fragilis', 1), ('Parasmittina rouvillei', 1), ('Gobius vittatus', 1), ('Conger conger', 1), ('Myriapora truncata', 2), ('Cliona celata', 1), ('Pachymatisma johnstonia', 2), ('Petrosia ficiformis', 1), ('Paracentrotus lividus', 1), ('Coris julis', 1), ('Echinocardium cordatum', 1), ('Holothuria tubulosa', 2), ('Hoplangia durotrix', 2), ('Centrolabrus melanocercus', 1), ('Edmundsella pedata', 1), ('Sabella spallanzanii', 1), ('Arbacia lixula', 1), ('Parazoanthus axinellae', 2), ('Reteporella mediterranea', 1), ('Scalarispongia scalaris', 1), ('Oblada melanura', 1), ('Chartella tenella', 1), ('Serpula vermicularis', 1), ('Pleraplysilla spinifera', 1), ('Marthasterias glacialis', 1), ('Ircinia variabilis', 1), ('Seriola dumerili', 1), ('Anemonia viridis', 1), ('Trididemnum cereum', 1), ('Dysidea avara', 1), ('Diplastrella bistellata', 1), ('Oscarella lobularis', 1), ('Sciaena umbra', 1), ('Terpios gelatinosus', 1), ('Agelas oroides', 1), ('Chromis chromis', 1), ('Gobius niger', 1), ('Crambe crambe', 1), ('Chondrosia reniformis', 1), ('Peltodoris atromaculata', 1)) as v(s, r)
where p.nome = 'Tunnel Azzurro' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1), ('Serranus scriba', 2), ('Diplodus puntazzo', 1), ('Sarpa salpa', 1), ('Muraena helena', 1), ('Oblada melanura', 1)) as v(s, r)
where p.nome = 'Punta dei Corvi' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Relitto del Texan AT-6A' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Gobius incognitus', 2), ('Symphodus cinereus', 1), ('Sepia officinalis', 1)) as v(s, r)
where p.nome = 'Relitto Romagna' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sparisoma cretense', 1), ('Diplodus vulgaris', 1), ('Balistes capriscus', 1), ('Sparus aurata', 1), ('Bothus podas', 1), ('Diplodus sargus', 2), ('Thalassoma pavo', 2), ('Oblada melanura', 1), ('Mullus surmuletus', 1), ('Caranx crysos', 1), ('Parablennius sanguinolentus', 1)) as v(s, r)
where p.nome = 'Faraglioni di Capo Spartivento' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sparisoma cretense', 1), ('Diplodus vulgaris', 1), ('Balistes capriscus', 1), ('Sparus aurata', 1), ('Bothus podas', 1), ('Diplodus sargus', 2), ('Thalassoma pavo', 2), ('Oblada melanura', 1), ('Mullus surmuletus', 1), ('Caranx crysos', 1), ('Parablennius sanguinolentus', 1), ('Pelagia noctiluca', 5), ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Secca del Candeliere' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hacelia attenuata', 1), ('Scorpaena scrofa', 1), ('Phycis phycis', 1), ('Uranoscopus scaber', 1), ('Spondyliosoma cantharus', 1), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Isolotto del Corno' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Hacelia attenuata', 1), ('Scorpaena scrofa', 1), ('Phycis phycis', 1), ('Uranoscopus scaber', 1)) as v(s, r)
where p.nome = 'Tacche Bianche' and p.regione = 'sardegna'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Callochiton doriae', 1), ('Lepidopleurus cajetanus', 1), ('Leptochiton algesirensis', 2), ('Ophidiaster ophidianus', 1), ('Thalassoma pavo', 6), ('Epinephelus marginatus', 7), ('Chromis chromis', 7), ('Ophioderma longicaudum', 2), ('Scorpaena notata', 2), ('Sphyraena viridensis', 4), ('Diplodus sargus', 5), ('Protula tubularia', 4), ('Flabellina affinis', 4), ('Chrysaora hysoscella', 3), ('Dentex dentex', 3), ('Galathea strigosa', 1), ('Syngnathus typhle', 1), ('Pinna rudis', 1), ('Salpa maxima', 1), ('Octopus vulgaris', 1), ('Scorpaena scrofa', 3), ('Electra posidoniae', 1), ('Sardina pilchardus', 3), ('Arbacia lixula', 1), ('Pegea confoederata', 1), ('Oblada melanura', 1), ('Hermodice carunculata', 1), ('Scorpaena porcus', 1), ('Crambe crambe', 2), ('Seriola dumerili', 2), ('Pseudocaranx dentex', 1), ('Diplodus vulgaris', 2), ('Coris julis', 6), ('Pinna nobilis', 1), ('Sarpa salpa', 5), ('Myriapora truncata', 3), ('Conger conger', 1), ('Serranus scriba', 1), ('Chondrosia reniformis', 1), ('Cratena peregrina', 1), ('Syngnathus tenuirostris', 1), ('Mycteroperca rubra', 1), ('Stenella coeruleoalba', 1)) as v(s, r)
where p.nome = 'Punta Falconiera · Omo Morto' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhyssoplax corallina', 1), ('Ophidiaster ophidianus', 1), ('Epinephelus marginatus', 18), ('Chromis chromis', 5), ('Ophioderma longicaudum', 1), ('Scorpaena notata', 1), ('Sphyraena viridensis', 3), ('Chrysaora hysoscella', 2), ('Dentex dentex', 2), ('Galathea strigosa', 1), ('Thalassoma pavo', 16), ('Diplodus sargus', 3), ('Pinna rudis', 1), ('Salpa maxima', 1), ('Octopus vulgaris', 1), ('Protula tubularia', 2), ('Sardina pilchardus', 2), ('Scorpaena scrofa', 1), ('Arbacia lixula', 1), ('Pegea confoederata', 1), ('Oblada melanura', 1), ('Hermodice carunculata', 1), ('Crambe crambe', 1), ('Seriola dumerili', 2), ('Pseudocaranx dentex', 1), ('Diplodus vulgaris', 1), ('Coris julis', 19), ('Myriapora truncata', 2), ('Conger conger', 1), ('Sarpa salpa', 17), ('Serranus scriba', 14), ('Mycteroperca rubra', 1), ('Pempheris rhomboidea', 12), ('Torquigener flavimaculosus', 10), ('Pterois miles', 11), ('Serranus cabrilla', 13), ('Sparisoma cretense', 13), ('Parupeneus forsskali', 14), ('Stephanolepis diaspros', 13), ('Fistularia commersonii', 13), ('Siganus rivulatus', 12), ('Siganus luridus', 11)) as v(s, r)
where p.nome = 'Secca della Colombara' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Callochiton doriae', 4), ('Lepidopleurus cajetanus', 1), ('Rhyssoplax corallina', 7)) as v(s, r)
where p.nome = 'Scoglio del Medico' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Callochiton doriae', 4), ('Rhyssoplax corallina', 1)) as v(s, r)
where p.nome = 'Punta Spalmatore · Piramidi' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Callochiton doriae', 1), ('Lepidopleurus cajetanus', 1), ('Leptochiton algesirensis', 2)) as v(s, r)
where p.nome = 'Sotto Zia Lisa' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Callochiton doriae', 4), ('Lepidopleurus cajetanus', 1), ('Rhyssoplax corallina', 7)) as v(s, r)
where p.nome = 'Grotta delle Cipree' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Callochiton doriae', 4), ('Lepidopleurus cajetanus', 1), ('Rhyssoplax corallina', 7)) as v(s, r)
where p.nome = 'Punta dell''Arpa' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Callochiton doriae', 4), ('Rhyssoplax corallina', 1), ('Pachycerianthus solitarius', 1), ('Parazoanthus axinellae', 3), ('Scorpaena notata', 3), ('Flabellina affinis', 2), ('Coris julis', 14), ('Sphyraena viridensis', 4), ('Marthasterias glacialis', 2), ('Myriapora truncata', 2), ('Sarpa salpa', 14), ('Crambe crambe', 3), ('Serranus scriba', 17), ('Thalassoma pavo', 21), ('Epinephelus marginatus', 18), ('Seriola dumerili', 2), ('Pelagia noctiluca', 1), ('Ophioderma longicaudum', 1), ('Chromis chromis', 6), ('Chondrosia reniformis', 3), ('Oblada melanura', 1), ('Paramuricea clavata', 2), ('Apogon imberbis', 4), ('Leptopsammia pruvoti', 2), ('Syngnathus typhle', 1), ('Symphodus tinca', 1), ('Sardina pilchardus', 1), ('Actinia mediterranea', 1), ('Arbacia lixula', 1), ('Muraena helena', 1), ('Mycteroperca rubra', 1), ('Diplodus vulgaris', 1), ('Epinephelus costae', 1), ('Axinyssa digitata', 1), ('Spirastrella cunctatrix', 1), ('Serranus cabrilla', 15), ('Umbraculum umbraculum', 1), ('Xyrichtys novacula', 1), ('Diplodus annularis', 1), ('Diplodus cervinus', 1), ('Diplodus puntazzo', 1), ('Monoplex parthenopeus', 1), ('Diplodus sargus', 1), ('Pinna rudis', 1), ('Anthias anthias', 1), ('Sphyraena barracuda', 1), ('Stephanolepis diaspros', 15), ('Torquigener flavimaculosus', 19), ('Siganus rivulatus', 14), ('Pterois miles', 11), ('Parupeneus forsskali', 11), ('Fistularia commersonii', 14), ('Pempheris rhomboidea', 15), ('Siganus luridus', 12), ('Sparisoma cretense', 14)) as v(s, r)
where p.nome = 'Sicchitello' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Callochiton doriae', 2), ('Lepidopleurus cajetanus', 1), ('Rhyssoplax corallina', 7)) as v(s, r)
where p.nome = 'Grotta dei Gamberi (Ustica)' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Callochiton doriae', 1), ('Lepidopleurus cajetanus', 1), ('Leptochiton algesirensis', 2), ('Ophidiaster ophidianus', 1), ('Thalassoma pavo', 18), ('Epinephelus marginatus', 18), ('Chromis chromis', 8), ('Ophioderma longicaudum', 2), ('Scorpaena notata', 2), ('Sphyraena viridensis', 4), ('Diplodus sargus', 6), ('Protula tubularia', 4), ('Flabellina affinis', 4), ('Symphodus cinereus', 1), ('Chrysaora hysoscella', 4), ('Dentex dentex', 3), ('Galathea strigosa', 1), ('Balistes capriscus', 1), ('Syngnathus typhle', 1), ('Pinna rudis', 1), ('Salpa maxima', 1), ('Octopus vulgaris', 1), ('Scorpaena scrofa', 3), ('Electra posidoniae', 1), ('Sardina pilchardus', 3), ('Arbacia lixula', 1), ('Pegea confoederata', 1), ('Oblada melanura', 1), ('Hermodice carunculata', 1), ('Coris julis', 19), ('Scorpaena porcus', 1), ('Crambe crambe', 2), ('Seriola dumerili', 2), ('Pseudocaranx dentex', 1), ('Diplodus vulgaris', 2), ('Pinna nobilis', 1), ('Sarpa salpa', 18), ('Myriapora truncata', 3), ('Conger conger', 1), ('Serranus scriba', 11), ('Chondrosia reniformis', 1), ('Cratena peregrina', 1), ('Syngnathus tenuirostris', 1), ('Mycteroperca rubra', 1), ('Stenella coeruleoalba', 1), ('Pempheris rhomboidea', 10), ('Torquigener flavimaculosus', 8), ('Pterois miles', 11), ('Serranus cabrilla', 12), ('Sparisoma cretense', 13), ('Parupeneus forsskali', 13), ('Stephanolepis diaspros', 12), ('Fistularia commersonii', 12), ('Siganus rivulatus', 11), ('Siganus luridus', 10)) as v(s, r)
where p.nome = 'Grotta della Pastizza' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Callochiton doriae', 1), ('Lepidopleurus cajetanus', 1), ('Leptochiton algesirensis', 2), ('Ophidiaster ophidianus', 1), ('Thalassoma pavo', 10), ('Epinephelus marginatus', 8), ('Chromis chromis', 9), ('Ophioderma longicaudum', 2), ('Scorpaena notata', 3), ('Sphyraena viridensis', 4), ('Diplodus sargus', 7), ('Protula tubularia', 4), ('Flabellina affinis', 5), ('Symphodus cinereus', 2), ('Chrysaora hysoscella', 5), ('Dentex dentex', 3), ('Galathea strigosa', 1), ('Balistes capriscus', 2), ('Cratena peregrina', 4), ('Syngnathus typhle', 2), ('Palaemon serratus', 1), ('Electra posidoniae', 2), ('Pinna rudis', 1), ('Reteporella mediterranea', 1), ('Salpa maxima', 1), ('Octopus vulgaris', 1), ('Plesionika narval', 1), ('Scorpaena scrofa', 3), ('Stenopus spinosus', 1), ('Sardina pilchardus', 3), ('Arbacia lixula', 1), ('Pegea confoederata', 1), ('Oblada melanura', 1), ('Hermodice carunculata', 1), ('Coris julis', 11), ('Scorpaena porcus', 1), ('Crambe crambe', 2), ('Seriola dumerili', 2), ('Pseudocaranx dentex', 1), ('Diplodus vulgaris', 2), ('Pinna nobilis', 1), ('Sarpa salpa', 7), ('Myriapora truncata', 3), ('Conger conger', 1), ('Serranus scriba', 1), ('Chondrosia reniformis', 1), ('Syngnathus tenuirostris', 1), ('Mycteroperca rubra', 1), ('Stenella coeruleoalba', 1), ('Siganus luridus', 1), ('Stephanolepis diaspros', 1), ('Sparisoma cretense', 1), ('Fistularia commersonii', 1), ('Siganus rivulatus', 1), ('Torquigener flavimaculosus', 1)) as v(s, r)
where p.nome = 'Grotta Totò' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Caretta caretta', 1), ('Velella velella', 4), ('Chrysaora hysoscella', 9), ('Pelagia noctiluca', 31)) as v(s, r)
where p.nome = 'Near Faraglioni' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Anemonia viridis', 1), ('Caretta caretta', 1), ('Pelagia noctiluca', 2), ('Cotylorhiza tuberculata', 1)) as v(s, r)
where p.nome = 'Secca di Capo Graziano' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Serranus scriba', 1), ('Oblada melanura', 1), ('Thalassoma pavo', 1), ('Haliotis tuberculata', 1), ('Pinctada radiata', 1), ('Anemonia viridis', 1), ('Caretta caretta', 2), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Grotta del Bue Marino (Filicudi)' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Sciara del Fuoco' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Chromis chromis', 1)) as v(s, r)
where p.nome = 'Relitto di Lisca Bianca' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 6), ('Leucothea multicornis', 1)) as v(s, r)
where p.nome = 'Strombolicchio' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Thalassoma pavo', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1)) as v(s, r)
where p.nome = 'San Simone 3' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 3), ('Gammarella fucicola', 1), ('Phtisica marina', 1), ('Pereionotus testudo', 1)) as v(s, r)
where p.nome = 'Secca del Toro' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Arca noae', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1)) as v(s, r)
where p.nome = 'Grotta del Cammello' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Maja crispata', 1), ('Anemonia viridis', 1), ('Oedalechilus labeo', 2), ('Gobius cobitis', 3), ('Diplodus puntazzo', 1), ('Bothus podas', 1), ('Gobius incognitus', 1), ('Sparus aurata', 1), ('Caranx crysos', 1), ('Sarpa salpa', 4), ('Pelagia noctiluca', 7), ('Symphodus mediterraneus', 1), ('Palaemon elegans', 1), ('Anomia ephippium', 1), ('Aiptasia mutabilis', 1), ('Pachygrapsus marmoratus', 1), ('Phorcus turbinatus', 2), ('Labrus merula', 1), ('Tripterygion tripteronotum', 1), ('Trachinotus ovatus', 1), ('Symphodus roissali', 1), ('Oblada melanura', 2), ('Symphodus rostratus', 1), ('Barbatia barbata', 2), ('Thalassoma pavo', 2), ('Clibanarius erythropus', 1), ('Muraena helena', 1), ('Sarcotragus spinosulus', 1), ('Diplodus annularis', 1), ('Cliona viridis', 1), ('Cliona celata', 1), ('Monoplex parthenopeus', 1), ('Hemimycale columella', 1), ('Diplodus vulgaris', 1), ('Symphodus tinca', 1), ('Echinaster sepositus', 1), ('Serranus scriba', 1), ('Chromis chromis', 2), ('Mullus surmuletus', 1), ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Faraglione di Levanzo' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Maja crispata', 1), ('Anemonia viridis', 1), ('Oedalechilus labeo', 2), ('Gobius cobitis', 3), ('Diplodus puntazzo', 1), ('Bothus podas', 1), ('Gobius incognitus', 1), ('Sparus aurata', 1), ('Caranx crysos', 1), ('Sarpa salpa', 4), ('Pelagia noctiluca', 5), ('Symphodus mediterraneus', 1), ('Palaemon elegans', 1), ('Anomia ephippium', 1), ('Aiptasia mutabilis', 1), ('Pachygrapsus marmoratus', 1), ('Phorcus turbinatus', 2), ('Labrus merula', 1), ('Tripterygion tripteronotum', 1), ('Trachinotus ovatus', 1), ('Symphodus roissali', 1), ('Oblada melanura', 2), ('Symphodus rostratus', 1), ('Barbatia barbata', 2), ('Thalassoma pavo', 2), ('Clibanarius erythropus', 1), ('Muraena helena', 1), ('Sarcotragus spinosulus', 1), ('Diplodus annularis', 1), ('Cliona viridis', 1), ('Cliona celata', 1), ('Monoplex parthenopeus', 1), ('Hemimycale columella', 1), ('Caretta caretta', 1), ('Diplodus vulgaris', 1), ('Symphodus tinca', 1), ('Echinaster sepositus', 1), ('Chromis chromis', 2), ('Mullus surmuletus', 1), ('Rhizostoma pulmo', 1), ('Jujubinus striatus', 1)) as v(s, r)
where p.nome = 'Relitto romano di Cala Minnola' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Oblada melanura', 1), ('Sarpa salpa', 2), ('Lithognathus mormyrus', 2), ('Aidablennius sphynx', 1), ('Bothus podas', 1), ('Diplodus vulgaris', 2)) as v(s, r)
where p.nome = 'San Vito Lo Capo · macine e relitto' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1), ('Moerella pulchella', 1)) as v(s, r)
where p.nome = 'Arco dell''Elefante' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Clibanarius erythropus', 1), ('Actinia mediterranea', 3), ('Diplodus sargus', 1), ('Phorcus turbinatus', 3), ('Sarpa salpa', 2), ('Glycymeris nummaria', 1), ('Chromis chromis', 5), ('Pachygrapsus marmoratus', 2), ('Naria spurca', 1), ('Serranus scriba', 1), ('Coscinasterias tenuispina', 1), ('Melarhaphe neritoides', 1), ('Thalassoma pavo', 4), ('Patella rustica', 1), ('Diplodus vulgaris', 3), ('Paracentrotus lividus', 2), ('Oedalechilus labeo', 1), ('Diplodus annularis', 1), ('Gobius incognitus', 1), ('Mullus surmuletus', 1), ('Patella caerulea', 1), ('Sarcotragus spinosulus', 2), ('Chamelea gallina', 1), ('Donax trunculus', 1)) as v(s, r)
where p.nome = 'Secca delle Femmine (Cefalù)' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Xiphias gladius', 1), ('Aequorea forskalea', 1), ('Cotylorhiza tuberculata', 8), ('Pelagia noctiluca', 20), ('Velella velella', 1), ('Mnemiopsis leidyi', 1), ('Chrysaora hysoscella', 1), ('Salpa maxima', 1), ('Tripterygion tripteronotum', 5), ('Ophioderma longicaudum', 2), ('Gouania willdenowi', 2), ('Pusillina radiata', 1), ('Pyrgostylus striatulus', 1), ('Trivia arctica', 1), ('Alvania discors', 1), ('Mola mola', 1), ('Patella caerulea', 1), ('Aidablennius sphynx', 1), ('Hygophum benoiti', 4), ('Diplecogaster bimaculata', 1), ('Lepadogaster lepadogaster', 1), ('Coris julis', 2), ('Macroramphosus gracilis', 1), ('Argyropelecus hemigymnus', 6), ('Chauliodus sloani', 7), ('Chlorophthalmus agassizi', 4), ('Amphibalanus amphitrite', 1), ('Ariosoma balearicum', 1), ('Muraena helena', 1), ('Clinitrachus argentatus', 3), ('Brama brama', 1), ('Gobius auratus', 1), ('Lepidopus caudatus', 2), ('Chelidonichthys lucerna', 2), ('Trachipterus trachypterus', 6), ('Zeus faber', 1), ('Pachycerianthus solitarius', 3), ('Boops boops', 2), ('Acanthonyx lunulatus', 5), ('Clibanarius erythropus', 1), ('Atherina boyeri', 2), ('Engraulis encrasicolus', 1), ('Torpedo marmorata', 1), ('Zu cristatus', 2), ('Arnoglossus grohmanni', 2), ('Sardina pilchardus', 2), ('Scomberesox saurus', 2), ('Thalassoma pavo', 1), ('Salaria pavo', 1), ('Astroides calycularis', 1), ('Sabella spallanzanii', 4), ('Aglaophenia pluma', 5), ('Polycera elegans', 3), ('Condylactis aurantiaca', 2), ('Calliactis parasitica', 2), ('Hexaplex trunculus', 1), ('Glycera tridactyla', 1), ('Cestopagurus timidus', 1), ('Bothus podas', 2), ('Gaidropsarus mediterraneus', 1), ('Deltentosteus quadrimaculatus', 1), ('Hymenocephalus italicus', 1), ('Maurolicus muelleri', 2), ('Micromesistius poutassou', 2), ('Myctophum punctatum', 2), ('Phycis blennoides', 1), ('Eunicella verrucosa', 1), ('Paramuricea clavata', 3), ('Synthecium evansi', 2), ('Muricopsis cristata', 1), ('Episcomitra zonata', 1), ('Cabestana cutacea', 1), ('Chloeia venusta', 1), ('Gnathophis mystax', 1), ('Anthias anthias', 1), ('Apogon imberbis', 1), ('Belone belone', 1), ('Parablennius sanguinolentus', 1), ('Capros aper', 1), ('Macroramphosus scolopax', 1), ('Serranus hepatus', 1), ('Cepola macrophthalma', 1), ('Citharus linguatula', 1), ('Symphodus melops', 1), ('Symphodus cinereus', 1), ('Dentex macrophthalmus', 1), ('Carapus acus', 1), ('Chromis chromis', 1), ('Coelorinchus caelorhincus', 1)) as v(s, r)
where p.nome = 'Relitto Rigoletto' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Cotylorhiza tuberculata', 1), ('Pelagia noctiluca', 1), ('Aidablennius sphynx', 1), ('Coryphoblennius galerita', 2)) as v(s, r)
where p.nome = 'Secca di Capo Sant''Alessio' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Scorpaena maderensis', 4), ('Sparus aurata', 1), ('Clavelina dellavallei', 1), ('Oblada melanura', 1), ('Coscinasterias tenuispina', 3), ('Apogon imberbis', 1), ('Pachygrapsus marmoratus', 4), ('Octopus vulgaris', 3), ('Synodus synodus', 2), ('Conus ventricosus', 1), ('Parablennius gattorugine', 2), ('Paracentrotus lividus', 1), ('Ophidiaster ophidianus', 4), ('Symphodus roissali', 1), ('Flabellina affinis', 2), ('Cratena peregrina', 2), ('Elysia timida', 1), ('Serranus cabrilla', 1), ('Sarpa salpa', 5), ('Muraena helena', 2), ('Peltodoris atromaculata', 1), ('Serranus scriba', 1), ('Gobius cobitis', 1), ('Eriphia verrucosa', 2), ('Percnon gibbesi', 2), ('Sepia officinalis', 1), ('Scartella cristata', 1), ('Chamelea gallina', 1), ('Diplodus sargus', 1), ('Sparisoma cretense', 1), ('Thalassoma pavo', 1), ('Clibanarius erythropus', 1), ('Siganus luridus', 1)) as v(s, r)
where p.nome = 'Grotta Azzurra (Taormina)' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Scorpaena maderensis', 4), ('Sparus aurata', 1), ('Clavelina dellavallei', 1), ('Oblada melanura', 1), ('Coscinasterias tenuispina', 3), ('Apogon imberbis', 1), ('Pachygrapsus marmoratus', 4), ('Octopus vulgaris', 3), ('Synodus synodus', 2), ('Conus ventricosus', 1), ('Parablennius gattorugine', 2), ('Paracentrotus lividus', 1), ('Ophidiaster ophidianus', 4), ('Symphodus roissali', 1), ('Flabellina affinis', 2), ('Cratena peregrina', 2), ('Elysia timida', 1), ('Serranus cabrilla', 1), ('Sarpa salpa', 5), ('Muraena helena', 2), ('Peltodoris atromaculata', 1), ('Serranus scriba', 1), ('Gobius cobitis', 1), ('Eriphia verrucosa', 2), ('Percnon gibbesi', 2), ('Sepia officinalis', 1), ('Scartella cristata', 1), ('Naria spurca', 1), ('Barbatia barbata', 1), ('Donax trunculus', 2), ('Acanthocardia tuberculata', 2), ('Bosemprella incarnata', 1), ('Anomia ephippium', 2), ('Chamelea gallina', 2), ('Arbacia lixula', 1), ('Aequipecten opercularis', 1), ('Pecten jacobaeus', 1), ('Callista chione', 1), ('Mactra stultorum', 1), ('Diplodus sargus', 1), ('Sparisoma cretense', 1), ('Thalassoma pavo', 1), ('Clibanarius erythropus', 1), ('Siganus luridus', 1)) as v(s, r)
where p.nome = 'Isola Bella' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Sparisoma cretense', 1), ('Thalassoma pavo', 1), ('Chromis chromis', 1), ('Ocenebra erinaceus', 1), ('Pelagia noctiluca', 2), ('Muraena helena', 1), ('Melarhaphe neritoides', 1), ('Tursiops truncatus', 3), ('Sphoeroides pachygaster', 4), ('Cotylorhiza tuberculata', 1), ('Mola mola', 1), ('Delphinus delphis', 1)) as v(s, r)
where p.nome = 'Ciclopi Reef' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Peltaster placenta', 1), ('Phtisica marina', 1), ('Rhizostoma pulmo', 1), ('Stenella coeruleoalba', 1), ('Gibbula turbinoides', 1), ('Eastonia rugosa', 1), ('Fissurella nubecula', 1), ('Leucophytia bidentata', 1), ('Steromphala adansonii', 1)) as v(s, r)
where p.nome = 'Relitto di Capo Mulini' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Barbatia barbata', 2), ('Lima lima', 1)) as v(s, r)
where p.nome = 'Secca del Capo (Plemmirio)' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus cervinus', 3), ('Epinephelus aeneus', 7), ('Paraleucilla magna', 1), ('Microcosmus squamiger', 1), ('Paranthura japonica', 1), ('Paracerceis sculpta', 1), ('Crassopleura maravignae', 1), ('Tritia corniculum', 1), ('Lepidochitona caprearum', 1), ('Acanthochitona crinita', 1), ('Ischnochiton rissoi', 1), ('Acanthochitona fascicularis', 1), ('Rhyssoplax olivacea', 1), ('Volvarina mitrella', 1)) as v(s, r)
where p.nome = 'Colonne romane di Marzamemi' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 2), ('Lajonkairia lajonkairii', 1), ('Tricolia pullus', 1), ('Echinolittorina punctata', 1), ('Irus irus', 1), ('Stramonita haemastoma', 1), ('Anomia ephippium', 1), ('Columbella rustica', 3), ('Polyophthalmus pictus', 4), ('Lysidice unicornis', 1), ('Ischnochiton rissoi', 1)) as v(s, r)
where p.nome = 'Secca dell''Isola delle Correnti' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 10), ('Caretta caretta', 4), ('Tursiops truncatus', 27), ('Naria spurca', 5), ('Zonaria pyrum', 4), ('Alvania lanciae', 1), ('Lobiger serradifalci', 1), ('Mitrella scripta', 2), ('Jujubinus striatus', 1), ('Aplus coccineus', 1), ('Rissoa auriscalpium', 1), ('Columbella rustica', 9), ('Odostomella doliolum', 1), ('Gibbula turbinoides', 1), ('Rissoa parva', 1), ('Tricolia tenuis', 1), ('Rissoa variabilis', 1), ('Cerithiopsis tubercularis', 1), ('Rissoa similis', 1), ('Tricolia pullus', 1), ('Alvania discors', 1), ('Alvania cancellata', 1), ('Bittium reticulatum', 1), ('Muricopsis cristata', 1), ('Chauvetia brunnea', 1), ('Rissoa guerinii', 1), ('Barleeia unifasciata', 1), ('Musculus costulatus', 1), ('Elysia viridis', 1), ('Conus ventricosus', 2), ('Chauvetia mamillata', 1), ('Alvania lineata', 1), ('Aplysia fasciata', 1), ('Marshallora adversa', 1), ('Bittium latreillii', 1), ('Alvania mamillata', 1), ('Gibberula miliaria', 1), ('Jujubinus gravinae', 1), ('Gibbula ardens', 1), ('Clanculus jussieui', 1), ('Haminoea hydatis', 1), ('Volvarina mitrella', 1), ('Tarantinaea lignaria', 1), ('Gyroscala commutata', 2), ('Coralliophila meyendorffii', 2), ('Cumia intertexta', 1), ('Phorcus turbinatus', 1), ('Tritia neritea', 1), ('Trivia mediterranea', 1), ('Payraudeautia intricata', 1), ('Haliotis tuberculata', 1), ('Diodora italica', 1), ('Episcomitra cornicula', 1), ('Smaragdia viridis', 1), ('Pisania striata', 1), ('Notocochlis dillwynii', 1), ('Aplus scacchianus', 1), ('Tritia corniculum', 1), ('Euthria cornea', 1), ('Pseudofusus rostratus', 6), ('Pinna rudis', 1), ('Cardites antiquatus', 1), ('Fusiturris similis', 1), ('Bolma rugosa', 1), ('Venus nux', 1), ('Lima lima', 1), ('Talitrus platycheles', 1)) as v(s, r)
where p.nome = 'Madonnina di Lampedusa' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Phtisica marina', 1), ('Pelagia noctiluca', 40), ('Rhizostoma pulmo', 1), ('Mnemiopsis leidyi', 4), ('Cotylorhiza tuberculata', 1), ('Aequorea forskalea', 1), ('Salpa maxima', 1), ('Tursiops truncatus', 12), ('Caretta caretta', 1), ('Columbella rustica', 6)) as v(s, r)
where p.nome = 'Secca del Formaggio' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Caretta caretta', 1), ('Tursiops truncatus', 1)) as v(s, r)
where p.nome = 'Isola di Lampione' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Patella caerulea', 1), ('Velella velella', 1), ('Aplysia dactylomela', 1), ('Pelagia noctiluca', 9), ('Carybdea marsupialis', 1), ('Haliotis tuberculata', 2), ('Gibbula fanulum', 2), ('Conus ventricosus', 2), ('Coralliophila meyendorffii', 1), ('Clanculus cruciatus', 2), ('Mitrella scripta', 1), ('Tritia incrassata', 2), ('Calliostoma laugieri', 4), ('Rhyssoplax olivacea', 2), ('Limaria hians', 1), ('Euthria cornea', 1), ('Naria spurca', 1), ('Episcomitra cornicula', 1), ('Barbatia barbata', 2), ('Manupecten pesfelis', 1), ('Opalia crenata', 1), ('Monoplex corrugatus', 2), ('Naticarius hebraeus', 1), ('Talisman scrobilator', 1), ('Venus verrucosa', 1), ('Muricopsis cristata', 2), ('Lima lima', 2), ('Clanculus jussieui', 1), ('Cumia intertexta', 1), ('Cabestana cutacea', 1), ('Aplus dorbignyi', 1), ('Alvania cimex', 2), ('Melarhaphe neritoides', 1), ('Clanculus corallinus', 2), ('Rissoa ventricosa', 1), ('Chama gryphoides', 1), ('Williamia gussoni', 1), ('Monophorus perversus', 1), ('Jujubinus striatus', 1), ('Jujubinus exasperatus', 1), ('Hiatella arctica', 1), ('Alvania discors', 1), ('Pisania striata', 1), ('Jujubinus gravinae', 1), ('Tricolia pullus', 1), ('Musculus costulatus', 1), ('Anomia ephippium', 1), ('Tricolia tenuis', 1), ('Rissoa violacea', 1), ('Steromphala racketti', 1), ('Bittium reticulatum', 1), ('Rissoa guerinii', 1), ('Barleeia unifasciata', 1), ('Rissoa similis', 1), ('Columbella rustica', 1), ('Irus irus', 1), ('Haminoea hydatis', 1), ('Acanthochitona fascicularis', 1), ('Arca noae', 1), ('Phorcus turbinatus', 1), ('Rissoa variabilis', 1), ('Alvania lanciae', 1), ('Spondylus gaederopus', 1), ('Alvania lineata', 1), ('Ocenebra edwardsii', 1), ('Gregariella petagnae', 1), ('Lucinella divaricata', 1), ('Striarca lactea', 1), ('Callochiton septemvalvis', 1), ('Odostomella doliolum', 1), ('Gibbula turbinoides', 1), ('Aidablennius sphynx', 1), ('Coryphoblennius galerita', 1), ('Tripterygion tripteronotum', 1)) as v(s, r)
where p.nome = 'Isola delle Femmine · itinerario est' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Patella caerulea', 1), ('Velella velella', 1), ('Aplysia dactylomela', 1), ('Pelagia noctiluca', 9), ('Carybdea marsupialis', 1), ('Haliotis tuberculata', 2), ('Gibbula fanulum', 2), ('Conus ventricosus', 2), ('Coralliophila meyendorffii', 1), ('Clanculus cruciatus', 2), ('Mitrella scripta', 1), ('Tritia incrassata', 2), ('Calliostoma laugieri', 4), ('Rhyssoplax olivacea', 2), ('Limaria hians', 1), ('Euthria cornea', 1), ('Naria spurca', 1), ('Episcomitra cornicula', 1), ('Barbatia barbata', 2), ('Manupecten pesfelis', 1), ('Opalia crenata', 1), ('Monoplex corrugatus', 2), ('Naticarius hebraeus', 1), ('Talisman scrobilator', 1), ('Venus verrucosa', 1), ('Muricopsis cristata', 2), ('Lima lima', 2), ('Clanculus jussieui', 1), ('Cumia intertexta', 1), ('Cabestana cutacea', 1), ('Aplus dorbignyi', 1), ('Alvania cimex', 2), ('Melarhaphe neritoides', 1), ('Clanculus corallinus', 2), ('Rissoa ventricosa', 1), ('Chama gryphoides', 1), ('Williamia gussoni', 1), ('Monophorus perversus', 1), ('Jujubinus striatus', 1), ('Jujubinus exasperatus', 1), ('Hiatella arctica', 1), ('Alvania discors', 1), ('Pisania striata', 1), ('Jujubinus gravinae', 1), ('Tricolia pullus', 1), ('Musculus costulatus', 1), ('Anomia ephippium', 1), ('Tricolia tenuis', 1), ('Rissoa violacea', 1), ('Steromphala racketti', 1), ('Bittium reticulatum', 1), ('Rissoa guerinii', 1), ('Barleeia unifasciata', 1), ('Rissoa similis', 1), ('Columbella rustica', 1), ('Irus irus', 1), ('Haminoea hydatis', 1), ('Acanthochitona fascicularis', 1), ('Arca noae', 1), ('Phorcus turbinatus', 1), ('Rissoa variabilis', 1), ('Alvania lanciae', 1), ('Spondylus gaederopus', 1), ('Alvania lineata', 1), ('Ocenebra edwardsii', 1), ('Gregariella petagnae', 1), ('Lucinella divaricata', 1), ('Striarca lactea', 1), ('Callochiton septemvalvis', 1), ('Odostomella doliolum', 1), ('Gibbula turbinoides', 1), ('Aidablennius sphynx', 1), ('Coryphoblennius galerita', 1), ('Tripterygion tripteronotum', 1)) as v(s, r)
where p.nome = 'Relitto Junkers Ju-52' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 13), ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Cala Gadir' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 6), ('Tursiops truncatus', 1), ('Brachidontes pharaonis', 1)) as v(s, r)
where p.nome = 'Punta Li Marsi' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Punta Tre Pietre' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Cala Tramontana' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Arca noae', 1), ('Cotylorhiza tuberculata', 1), ('Pelagia noctiluca', 2)) as v(s, r)
where p.nome = 'Relitto dei Cannoni' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Caretta caretta', 1), ('Branchiomma bairdi', 1), ('Pelagia noctiluca', 49), ('Chrysaora hysoscella', 2), ('Rhizostoma pulmo', 4), ('Aequorea forskalea', 1), ('Cotylorhiza tuberculata', 1)) as v(s, r)
where p.nome = 'Relitto Carmelo Lo Porto (Palumbo)' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Barbatia barbata', 2), ('Muricopsis cristata', 1), ('Lima lima', 1)) as v(s, r)
where p.nome = 'Lingua del Gigante' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Barbatia barbata', 2), ('Lima lima', 1)) as v(s, r)
where p.nome = 'Grotte del Capo' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Barbatia barbata', 2), ('Thalassoma pavo', 1), ('Bolma rugosa', 1), ('Muricopsis cristata', 1), ('Lima lima', 1), ('Cotylorhiza tuberculata', 1), ('Steromphala divaricata', 1), ('Phorcus articulatus', 1), ('Cardita calyculata', 1), ('Echinolittorina punctata', 1), ('Steromphala racketti', 1), ('Porcellana platycheles', 1), ('Episcomitra cornicula', 2)) as v(s, r)
where p.nome = 'Gli Archi' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Muricopsis cristata', 1), ('Pelagia noctiluca', 1), ('Cotylorhiza tuberculata', 1), ('Steromphala divaricata', 1), ('Phorcus articulatus', 1), ('Cardita calyculata', 1), ('Echinolittorina punctata', 1), ('Steromphala racketti', 1), ('Porcellana platycheles', 1), ('Episcomitra cornicula', 2)) as v(s, r)
where p.nome = 'Costone di Capo Meli' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Barbatia barbata', 2), ('Thalassoma pavo', 1), ('Bolma rugosa', 1), ('Muricopsis cristata', 1), ('Lima lima', 1)) as v(s, r)
where p.nome = 'Grotta delle Corvine (Plemmirio)' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Barbatia barbata', 2), ('Thalassoma pavo', 1), ('Bolma rugosa', 1), ('Muricopsis cristata', 1), ('Lima lima', 1), ('Cotylorhiza tuberculata', 1), ('Steromphala divaricata', 1), ('Phorcus articulatus', 1), ('Cardita calyculata', 1), ('Echinolittorina punctata', 1), ('Steromphala racketti', 1), ('Porcellana platycheles', 1), ('Episcomitra cornicula', 2)) as v(s, r)
where p.nome = 'Grotta delle Stalattiti' and p.regione = 'sicilia'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Apogon imberbis', 1), ('Coris julis', 1), ('Mullus surmuletus', 1), ('Octopus vulgaris', 1), ('Muraena helena', 1), ('Aequorea forskalea', 1), ('Pelagia noctiluca', 1), ('Myriapora truncata', 1), ('Felimare picta', 1), ('Rissoa auriscalpium', 1), ('Alvania lanciae', 1), ('Alvania lineata', 1), ('Odostomella doliolum', 1), ('Papillicardium papillosum', 1), ('Venus nux', 1), ('Weinkauffia turgidula', 1), ('Lima lima', 1), ('Gouldia minima', 1), ('Williamia gussoni', 1), ('Eriphia verrucosa', 1), ('Pinnotheres pisum', 1), ('Cyrillia linearis', 2), ('Calliostoma laugieri', 1)) as v(s, r)
where p.nome = 'Scoglietto · Parete delle cernie' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Apogon imberbis', 1), ('Coris julis', 1), ('Mullus surmuletus', 1), ('Octopus vulgaris', 1), ('Muraena helena', 1), ('Aequorea forskalea', 1), ('Myriapora truncata', 1), ('Felimare picta', 1), ('Rissoa auriscalpium', 1), ('Alvania lanciae', 1), ('Alvania lineata', 1), ('Odostomella doliolum', 1), ('Papillicardium papillosum', 1), ('Venus nux', 1), ('Weinkauffia turgidula', 1), ('Lima lima', 1), ('Gouldia minima', 1), ('Williamia gussoni', 1), ('Eriphia verrucosa', 1), ('Pinnotheres pisum', 1), ('Cyrillia linearis', 2), ('Calliostoma laugieri', 1)) as v(s, r)
where p.nome = 'Scoglietto · I Grottoni' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Aequorea forskalea', 1), ('Myriapora truncata', 1), ('Felimare picta', 1), ('Odostomella doliolum', 1), ('Papillicardium papillosum', 1), ('Venus nux', 1), ('Weinkauffia turgidula', 1), ('Lima lima', 1), ('Gouldia minima', 1), ('Williamia gussoni', 1), ('Eriphia verrucosa', 1), ('Pinnotheres pisum', 1), ('Cyrillia linearis', 2), ('Calliostoma laugieri', 1)) as v(s, r)
where p.nome = 'Scoglietto · Cristo degli abissi' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pachygrapsus marmoratus', 1), ('Pelagia noctiluca', 3), ('Myriapora truncata', 1), ('Felimare picta', 1), ('Odostomella doliolum', 1), ('Papillicardium papillosum', 1), ('Venus nux', 1), ('Weinkauffia turgidula', 1), ('Lima lima', 1), ('Gouldia minima', 1), ('Williamia gussoni', 1), ('Eriphia verrucosa', 1), ('Pinnotheres pisum', 1)) as v(s, r)
where p.nome = 'Secca di Santa Lucia' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 7), ('Pachygrapsus marmoratus', 1), ('Babelomurex cariniferus', 1), ('Gammarella fucicola', 1), ('Phtisica marina', 1)) as v(s, r)
where p.nome = 'Scoglio della Nave' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 7), ('Pachygrapsus marmoratus', 1), ('Babelomurex cariniferus', 1), ('Gammarella fucicola', 1), ('Phtisica marina', 1)) as v(s, r)
where p.nome = 'Scoglio della Nave esterna' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 5), ('Pachygrapsus marmoratus', 1), ('Babelomurex cariniferus', 1), ('Bittium reticulatum', 1), ('Alvania discors', 1), ('Rissoa auriscalpium', 1), ('Alvania cancellata', 1), ('Alvania cimex', 1), ('Gammarella fucicola', 1), ('Phtisica marina', 1)) as v(s, r)
where p.nome = 'Le Tre Secche' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 5), ('Babelomurex cariniferus', 1), ('Bittium reticulatum', 1), ('Alvania discors', 1), ('Rissoa auriscalpium', 1), ('Alvania cancellata', 1), ('Alvania cimex', 1), ('Gammarella fucicola', 1), ('Phtisica marina', 1)) as v(s, r)
where p.nome = 'Secca del Viticcio' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 7), ('Pachygrapsus marmoratus', 1), ('Babelomurex cariniferus', 1), ('Gammarella fucicola', 1), ('Phtisica marina', 1)) as v(s, r)
where p.nome = 'Secca del Semaforo' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 7), ('Pachygrapsus marmoratus', 1), ('Babelomurex cariniferus', 1), ('Gammarella fucicola', 1), ('Phtisica marina', 1)) as v(s, r)
where p.nome = 'Capo d''Enfola' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Apogon imberbis', 1), ('Coris julis', 1), ('Mullus surmuletus', 1), ('Octopus vulgaris', 1), ('Muraena helena', 1), ('Actinia mediterranea', 1), ('Platynereis dumerilii', 6), ('Bugula neritina', 1), ('Paraleucilla magna', 1), ('Styela plicata', 3), ('Aequorea forskalea', 1), ('Pelagia noctiluca', 14), ('Cotylorhiza tuberculata', 1), ('Myriapora truncata', 1), ('Felimare picta', 1), ('Rissoa auriscalpium', 1), ('Alvania lanciae', 1), ('Alvania lineata', 1), ('Eriphia verrucosa', 1), ('Pinnotheres pisum', 1)) as v(s, r)
where p.nome = 'Relitto dell''Aereo' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Sepia officinalis', 1), ('Rhizostoma pulmo', 1), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Relitto Elviscot' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Barbatia barbata', 1), ('Patella ulyssiponensis', 1), ('Petrosia ficiformis', 2), ('Ircinia variabilis', 1), ('Chondrosia reniformis', 1)) as v(s, r)
where p.nome = 'Formiche della Zanca' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Chromis chromis', 1), ('Mullus surmuletus', 1), ('Symphodus mediterraneus', 1), ('Sarpa salpa', 1), ('Oblada melanura', 1), ('Protula tubularia', 1), ('Barbatia barbata', 1), ('Patella ulyssiponensis', 1), ('Actinia mediterranea', 1)) as v(s, r)
where p.nome = 'Punta della Madonna (Elba)' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Muraena helena', 2), ('Phorcus turbinatus', 1), ('Actinia mediterranea', 1), ('Percnon gibbesi', 1), ('Chromis chromis', 1), ('Thalassoma pavo', 1), ('Sarpa salpa', 1), ('Coris julis', 1), ('Oblada melanura', 1), ('Labrus merula', 1), ('Serranus scriba', 1), ('Aplysina cavernicola', 2), ('Cotylorhiza tuberculata', 1), ('Mitrella scripta', 1), ('Bolma rugosa', 1), ('Muricopsis cristata', 1), ('Diodora graeca', 1), ('Moerella donacina', 1), ('Jujubinus exasperatus', 1), ('Trivia arctica', 1), ('Clanculus corallinus', 1), ('Ctena decussata', 1), ('Jujubinus striatus', 1), ('Volvarina mitrella', 1), ('Emarginula octaviana', 1), ('Manupecten pesfelis', 1), ('Tritia incrassata', 1), ('Arcopella balaustina', 1), ('Emarginula huzardii', 1), ('Calliostoma laugieri', 1), ('Rissoina bruguieri', 1), ('Patella caerulea', 1), ('Emarginula sicula', 1), ('Clanculus jussieui', 1), ('Homalopoma sanguineum', 1), ('Venus verrucosa', 1), ('Mytilus galloprovincialis', 1), ('Spondylus gaederopus', 1), ('Diodora gibberula', 1), ('Bittium reticulatum', 1), ('Turritella turbona', 1), ('Nucula nucleus', 1), ('Haliotis tuberculata', 1), ('Tricolia tenuis', 1), ('Episcomitra cornicula', 1), ('Calyptraea chinensis', 1), ('Simnia spelta', 1), ('Papillicardium papillosum', 1), ('Clanculus cruciatus', 1), ('Lima lima', 1), ('Arca noae', 1), ('Flexopecten hyalinus', 1), ('Calliostoma conulus', 1), ('Talochlamys multistriata', 1), ('Limaria hians', 1), ('Laevicardium crassum', 1), ('Barbatia barbata', 1), ('Tricolia speciosa', 1), ('Cardita calyculata', 1), ('Glycymeris glycymeris', 1)) as v(s, r)
where p.nome = 'Secca di Capo Fonza' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Aplysina cavernicola', 2), ('Cotylorhiza tuberculata', 1), ('Laevicardium oblongum', 1), ('Galeodea rugosa', 1), ('Alvania lineata', 1), ('Manzonia crassa', 1), ('Pseudomangelia vauquelini', 1), ('Caecum subannulatum', 1), ('Epitonium turtonis', 1), ('Alvania cancellata', 1), ('Emarginula sicula', 1), ('Alvania rudis', 1), ('Capulus ungaricus', 1), ('Skeneopsis planorbis', 1), ('Tectura virginea', 1), ('Retusa truncatula', 1), ('Turritella turbona', 1), ('Scissurella costata', 1), ('Cyrillia linearis', 1), ('Alvania geryonia', 1), ('Haedropleura septangularis', 1), ('Rissoa parva', 1), ('Eulimella acicula', 1)) as v(s, r)
where p.nome = 'Secca del Careno' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Coris julis', 6), ('Muraena helena', 3), ('Diplodus sargus', 5), ('Serranus scriba', 8), ('Thalassoma pavo', 4), ('Diplodus vulgaris', 6), ('Sarcotragus spinosulus', 1), ('Pinna rudis', 2), ('Chromis chromis', 5), ('Symphodus tinca', 4), ('Gobius geniporus', 2), ('Apogon imberbis', 5), ('Symphodus ocellatus', 2), ('Manupecten pesfelis', 1), ('Anemonia viridis', 2), ('Scorpaena scrofa', 1), ('Tripterygion delaisi', 3), ('Mullus surmuletus', 1), ('Symphodus doderleini', 1), ('Symphodus rostratus', 1), ('Symphodus mediterraneus', 1), ('Agelas oroides', 1), ('Parablennius pilicornis', 1), ('Hacelia attenuata', 1), ('Halocynthia papillosa', 1), ('Flabellina affinis', 1), ('Acanthocardia tuberculata', 1), ('Pelagia noctiluca', 1), ('Mytilus galloprovincialis', 1), ('Sepia officinalis', 4), ('Anomia ephippium', 1), ('Octopus vulgaris', 1), ('Heliacus fallaciosus', 1), ('Philippia hybrida', 1), ('Tripterygion tripteronotum', 1)) as v(s, r)
where p.nome = 'Punta Morcone' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Echinaster sepositus', 1), ('Pelagia noctiluca', 2), ('Serranus scriba', 1), ('Chondrosia reniformis', 1), ('Aidablennius sphynx', 1), ('Coryphoblennius galerita', 1)) as v(s, r)
where p.nome = 'Scoglio del Remaiolo' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Gobius geniporus', 2), ('Serranus scriba', 1), ('Symphodus tinca', 1), ('Manupecten pesfelis', 1), ('Coris julis', 3), ('Apogon imberbis', 2), ('Chromis chromis', 2), ('Diplodus vulgaris', 1), ('Muraena helena', 1), ('Anemonia viridis', 1), ('Scorpaena scrofa', 1), ('Tripterygion delaisi', 2), ('Mullus surmuletus', 1), ('Thalassoma pavo', 1), ('Symphodus doderleini', 1), ('Symphodus rostratus', 1), ('Tripterygion tripteronotum', 1)) as v(s, r)
where p.nome = 'Punta Galera' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Echinaster sepositus', 1), ('Pelagia noctiluca', 2), ('Serranus scriba', 1), ('Chondrosia reniformis', 1), ('Phorcus turbinatus', 1), ('Patella rustica', 1), ('Haliotis tuberculata', 2), ('Cotylorhiza tuberculata', 1), ('Luria lurida', 1), ('Similipecten similis', 1), ('Glycymeris bimaculata', 1), ('Pinna nobilis', 1), ('Bolinus brandaris', 1), ('Manupecten pesfelis', 1), ('Lipophrys trigloides', 1)) as v(s, r)
where p.nome = 'Picchi di Pablo' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 4)) as v(s, r)
where p.nome = 'Punta delle Cannelle' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Ischnochiton rissoi', 1), ('Argonauta argo', 1)) as v(s, r)
where p.nome = 'Secca del Frate' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 2), ('Ischnochiton rissoi', 1), ('Tylodina perversa', 2), ('Epitonium pulchellum', 1), ('Babelomurex cariniferus', 1), ('Tritia lima', 1), ('Tetrarca tetragona', 1), ('Monoplex parthenopeus', 1), ('Coryphoblennius galerita', 1)) as v(s, r)
where p.nome = 'Isolotto di Cerboli' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Thuridilla hopei', 2)) as v(s, r)
where p.nome = 'Le Formiche di Grosseto' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Naticarius stercusmuscarum', 1), ('Xantho poressa', 1), ('Sabellaria alveolata', 1), ('Achelous hastatus', 1), ('Amphiduros fuscescens', 1), ('Mnemiopsis leidyi', 2), ('Steromphala racketti', 1), ('Steromphala divaricata', 1), ('Solemya togata', 1)) as v(s, r)
where p.nome = 'Scoglio della Troia e Porcellini' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Arbacia lixula', 1), ('Diplodus sargus', 1), ('Diplodus vulgaris', 2), ('Chromis chromis', 1), ('Muraena helena', 1), ('Oblada melanura', 1), ('Thalassoma pavo', 2), ('Sarpa salpa', 1), ('Symphodus tinca', 1), ('Pelagia noctiluca', 2), ('Apogon imberbis', 1), ('Gobius geniporus', 1), ('Mullus barbatus', 1), ('Tripterygion delaisi', 2), ('Cyrillia linearis', 18), ('Jujubinus exasperatus', 8), ('Calliostoma conulus', 1)) as v(s, r)
where p.nome = 'Secca della Croce' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Aidablennius sphynx', 4), ('Halocynthia papillosa', 1), ('Gobius cruentatus', 1), ('Eunicella cavolini', 1), ('Coris julis', 1), ('Hacelia attenuata', 1), ('Cratena peregrina', 1), ('Centrostephanus longispinus', 1), ('Parazoanthus axinellae', 2), ('Symphodus mediterraneus', 2), ('Myriapora truncata', 1), ('Tripterygion delaisi', 5), ('Phorbas tenacior', 2), ('Pinna rudis', 1), ('Celleporina mangnevillana', 1), ('Symphodus ocellatus', 4), ('Crambe crambe', 1), ('Serpula vermicularis', 1), ('Paramuricea clavata', 1), ('Thuridilla hopei', 2), ('Symphodus rostratus', 2), ('Callionymus pusillus', 1), ('Bothus podas', 3), ('Tripterygion tripteronotum', 2), ('Gobius geniporus', 1), ('Gobius niger', 1), ('Centrolabrus melanocercus', 1), ('Symphodus cinereus', 2), ('Parablennius tentacularis', 1), ('Lipophrys trigloides', 2), ('Microlipophrys canevae', 2), ('Parablennius incognitus', 1), ('Gobius fallax', 2), ('Oedalechilus labeo', 1), ('Parablennius sanguinolentus', 1), ('Ariosoma balearicum', 1), ('Symphodus melops', 1), ('Lepidotrigla cavillone', 1), ('Zeus faber', 1), ('Scorpaena notata', 2), ('Chelidonichthys lastoviza', 1), ('Syngnathus acus', 1), ('Thalassoma pavo', 1), ('Diplecogaster bimaculata', 1), ('Condylactis aurantiaca', 1)) as v(s, r)
where p.nome = 'Punta del Fenaio' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Mnemiopsis leidyi', 1), ('Pelagia noctiluca', 2)) as v(s, r)
where p.nome = 'Grotte dell''Allume' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Arbacia lixula', 1), ('Diplodus sargus', 1), ('Diplodus vulgaris', 2), ('Chromis chromis', 1), ('Muraena helena', 1), ('Oblada melanura', 1), ('Thalassoma pavo', 2), ('Sarpa salpa', 1), ('Symphodus tinca', 1), ('Pelagia noctiluca', 6), ('Mnemiopsis leidyi', 1), ('Apogon imberbis', 1), ('Gobius geniporus', 1), ('Mullus barbatus', 1), ('Tripterygion delaisi', 2), ('Cyrillia linearis', 18), ('Jujubinus exasperatus', 8), ('Calliostoma conulus', 1)) as v(s, r)
where p.nome = 'Le Scole' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Diplodus vulgaris', 1), ('Serranus scriba', 1), ('Thalassoma pavo', 2), ('Paracentrotus lividus', 1), ('Oblada melanura', 1), ('Diplodus sargus', 1), ('Oedalechilus labeo', 1), ('Coris julis', 1), ('Synodus saurus', 2), ('Symphodus tinca', 1), ('Xantho hydrophilus', 1), ('Percnon gibbesi', 1), ('Venus verrucosa', 1), ('Xantho poressa', 1), ('Diogenes pugilator', 1), ('Gobius geniporus', 5), ('Gobius bucchichi', 9), ('Gobius auratus', 7), ('Deltentosteus collonianus', 1), ('Gobius niger', 1), ('Gobius fallax', 2), ('Gobius cruentatus', 1), ('Tripterygion tripteronotum', 3), ('Boops boops', 1), ('Aidablennius sphynx', 2), ('Symphodus roissali', 2), ('Lipophrys trigloides', 1), ('Atherina boyeri', 1), ('Microlipophrys canevae', 1), ('Syngnathus acus', 1), ('Parablennius gattorugine', 1), ('Tripterygion delaisi', 1), ('Diplecogaster bimaculata', 2), ('Gymnammodytes cicerelus', 1), ('Citharus linguatula', 1), ('Blennius ocellaris', 1), ('Gouania willdenowi', 1), ('Lepadogaster candolii', 1), ('Monoplex parthenopeus', 1)) as v(s, r)
where p.nome = 'Secca del Serrone' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Pereionotus testudo', 1), ('Gammarella fucicola', 1), ('Callochiton doriae', 1), ('Acanthochitona fascicularis', 1), ('Jujubinus exasperatus', 8), ('Pelagia noctiluca', 1), ('Manzonia crassa', 1), ('Bolma rugosa', 1), ('Gibbula turbinoides', 1), ('Caecum subannulatum', 1), ('Homalopoma sanguineum', 1), ('Alvania pagodula', 1), ('Tricolia pullus', 1), ('Vitreolina philippi', 1), ('Omalogyra atomus', 1), ('Odostomella doliolum', 1), ('Isara cornea', 2), ('Cyrillia linearis', 3), ('Jujubinus gravinae', 18), ('Calliostoma laugieri', 20), ('Calliostoma conulus', 2), ('Jujubinus striatus', 9)) as v(s, r)
where p.nome = 'Relitto Anna Bianca' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 2), ('Pereionotus testudo', 2), ('Gammarella fucicola', 2), ('Callochiton doriae', 1), ('Acanthochitona fascicularis', 1), ('Thuridilla hopei', 3), ('Cotylorhiza tuberculata', 1), ('Jujubinus exasperatus', 8), ('Pelagia noctiluca', 1), ('Manzonia crassa', 1), ('Bolma rugosa', 1), ('Gibbula turbinoides', 1), ('Caecum subannulatum', 1), ('Homalopoma sanguineum', 1), ('Alvania pagodula', 1), ('Tricolia pullus', 1), ('Vitreolina philippi', 1), ('Omalogyra atomus', 1), ('Odostomella doliolum', 1), ('Isara cornea', 2), ('Cyrillia linearis', 3), ('Jujubinus gravinae', 18), ('Calliostoma laugieri', 23), ('Calliostoma conulus', 2), ('Jujubinus striatus', 9)) as v(s, r)
where p.nome = 'Relitto Nasim II' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 2), ('Pereionotus testudo', 2), ('Gammarella fucicola', 2), ('Thuridilla hopei', 3), ('Cotylorhiza tuberculata', 1), ('Jujubinus exasperatus', 8), ('Pelagia noctiluca', 1), ('Manzonia crassa', 1), ('Bolma rugosa', 1), ('Gibbula turbinoides', 1), ('Caecum subannulatum', 1), ('Homalopoma sanguineum', 1), ('Alvania pagodula', 1), ('Tricolia pullus', 1), ('Vitreolina philippi', 1), ('Omalogyra atomus', 1), ('Odostomella doliolum', 1), ('Isara cornea', 2), ('Cyrillia linearis', 3), ('Jujubinus gravinae', 18), ('Calliostoma laugieri', 23), ('Calliostoma conulus', 2), ('Jujubinus striatus', 9)) as v(s, r)
where p.nome = 'Archetti' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Pereionotus testudo', 1), ('Gammarella fucicola', 1), ('Cotylorhiza tuberculata', 2), ('Thuridilla hopei', 3), ('Jujubinus exasperatus', 8), ('Pelagia noctiluca', 1), ('Manzonia crassa', 1), ('Bolma rugosa', 1), ('Gibbula turbinoides', 1), ('Caecum subannulatum', 1), ('Homalopoma sanguineum', 1), ('Alvania pagodula', 1), ('Tricolia pullus', 1), ('Vitreolina philippi', 1), ('Omalogyra atomus', 1), ('Odostomella doliolum', 1), ('Isara cornea', 2), ('Cyrillia linearis', 3), ('Jujubinus gravinae', 18), ('Calliostoma laugieri', 23), ('Calliostoma conulus', 2), ('Jujubinus striatus', 9)) as v(s, r)
where p.nome = 'Punta Secca (Giannutri)' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Bolma rugosa', 1)) as v(s, r)
where p.nome = 'Cala dei Santi' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Arca noae', 1), ('Glycymeris pilosa', 1), ('Haliotis tuberculata', 1), ('Manupecten pesfelis', 1), ('Acanthocardia deshayesii', 1), ('Jujubinus exasperatus', 5)) as v(s, r)
where p.nome = 'Scoglio Sommerso' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Capo d''Uomo' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhizostoma pulmo', 1)) as v(s, r)
where p.nome = 'Secca della Maddalena' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Scissurella costata', 1), ('Parastrophia asturiana', 1), ('Weinkauffia turgidula', 1)) as v(s, r)
where p.nome = 'Argentarola' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Serranus scriba', 2), ('Octopus vulgaris', 1), ('Coris julis', 4), ('Coryphaena hippurus', 1), ('Thalassoma pavo', 1), ('Apogon imberbis', 1), ('Symphodus tinca', 1), ('Sarpa salpa', 2), ('Trachinotus ovatus', 1), ('Mugil cephalus', 1), ('Diplodus sargus', 2), ('Oedalechilus labeo', 1), ('Cotylorhiza tuberculata', 2), ('Blennius ocellaris', 1), ('Steromphala divaricata', 7), ('Jujubinus exasperatus', 2)) as v(s, r)
where p.nome = 'Punta Lividonia' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Serranus scriba', 2), ('Octopus vulgaris', 1), ('Coris julis', 4), ('Coryphaena hippurus', 1), ('Thalassoma pavo', 1), ('Apogon imberbis', 1), ('Symphodus tinca', 1), ('Sarpa salpa', 2), ('Trachinotus ovatus', 1), ('Mugil cephalus', 1), ('Diplodus sargus', 2), ('Oedalechilus labeo', 1), ('Scissurella costata', 1), ('Parastrophia asturiana', 1), ('Weinkauffia turgidula', 1)) as v(s, r)
where p.nome = 'Cala Cacciarella' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Serranus scriba', 2), ('Octopus vulgaris', 1), ('Coris julis', 4), ('Coryphaena hippurus', 1), ('Thalassoma pavo', 1), ('Apogon imberbis', 1), ('Symphodus tinca', 1), ('Sarpa salpa', 2), ('Trachinotus ovatus', 1), ('Mugil cephalus', 1), ('Diplodus sargus', 2), ('Oedalechilus labeo', 1), ('Scissurella costata', 1), ('Parastrophia asturiana', 1), ('Weinkauffia turgidula', 1)) as v(s, r)
where p.nome = 'Cala Grande Nord' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Ctena decussata', 1), ('Homalopoma sanguineum', 1), ('Clanculus corallinus', 1), ('Bulla striata', 1), ('Clanculus cruciatus', 1), ('Columbella rustica', 1), ('Gouldia minima', 2), ('Antalis vulgaris', 1), ('Jujubinus striatus', 1), ('Marshallora adversa', 1), ('Crisilla semistriata', 1), ('Gibbula turbinoides', 1), ('Diodora gibberula', 1), ('Megastomia conoidea', 1), ('Caecum subannulatum', 2), ('Jujubinus exasperatus', 2), ('Patella rustica', 1), ('Rissoa guerinii', 2), ('Emarginula huzardii', 1), ('Alvania lineata', 1), ('Rissoina bruguieri', 1), ('Conus ventricosus', 1), ('Calyptraea chinensis', 1), ('Alvania geryonia', 1), ('Crepidula unguiformis', 1), ('Lima lima', 1), ('Gibberula philippii', 1), ('Steromphala varia', 1), ('Melarhaphe neritoides', 1), ('Caecum trachea', 1), ('Alvania pagodula', 1), ('Rissoa violacea', 2), ('Manzonia crassa', 1), ('Parastrophia asturiana', 2), ('Truncatella subcylindrica', 1), ('Muricopsis cristata', 1), ('Teredo navalis', 1), ('Bittium latreillii', 1), ('Glans trapezia', 1), ('Gibberula miliaria', 1), ('Cerithiopsis tubercularis', 1), ('Pyrgostylus striatulus', 1), ('Mangelia costata', 1), ('Alvania mamillata', 1), ('Smaragdia viridis', 2), ('Papillicardium papillosum', 1), ('Lucinella divaricata', 1), ('Ocinebrina aciculata', 1), ('Pusillina radiata', 1), ('Alvania discors', 1), ('Striarca lactea', 1), ('Turritella turbona', 1), ('Tricolia speciosa', 1), ('Mangelia unifasciata', 1), ('Cardites antiquatus', 1), ('Scissurella costata', 2), ('Alvania cancellata', 1), ('Tectura virginea', 1), ('Limaria tuberculata', 1), ('Talochlamys multistriata', 1), ('Mimachlamys varia', 1), ('Flexopecten hyalinus', 1), ('Trivia arctica', 1), ('Weinkauffia turgidula', 1), ('Gibbula fanulum', 1), ('Barbatia barbata', 1), ('Arca noae', 1), ('Emarginula adriatica', 1), ('Tectonatica sagraiana', 1), ('Coralliophila meyendorffii', 1)) as v(s, r)
where p.nome = 'Punta del Bove' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Leptopsammia pruvoti', 1), ('Cladocora caespitosa', 1), ('Hoplangia durotrix', 1)) as v(s, r)
where p.nome = 'Secca di Zannea' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Coris julis', 3), ('Oblada melanura', 2), ('Gobius incognitus', 4), ('Diplodus annularis', 2), ('Sarpa salpa', 7), ('Lithognathus mormyrus', 1), ('Chromis chromis', 4), ('Serranus scriba', 6), ('Apogon imberbis', 3), ('Diplodus vulgaris', 1), ('Thalassoma pavo', 5), ('Parablennius sanguinolentus', 4), ('Diplodus sargus', 9), ('Sparisoma cretense', 1), ('Sparus aurata', 2), ('Bothus podas', 1), ('Oedalechilus labeo', 8), ('Symphodus tinca', 2), ('Boops boops', 3), ('Actinia mediterranea', 1), ('Mullus surmuletus', 1), ('Phorcus turbinatus', 1), ('Paranthura japonica', 1), ('Rhizostoma pulmo', 6), ('Carybdea marsupialis', 1), ('Velella velella', 1), ('Cotylorhiza tuberculata', 2), ('Blennius ocellaris', 1), ('Pusillina radiata', 2), ('Crisilla semistriata', 1), ('Alvania geryonia', 2), ('Lepidopus caudatus', 1), ('Scorpaena notata', 2), ('Scorpaena porcus', 2), ('Trachinus draco', 1), ('Trachurus trachurus', 1), ('Uranoscopus scaber', 1), ('Gobius niger', 2), ('Scyliorhinus canicula', 1), ('Lepidorhombus boscii', 1), ('Ariosoma balearicum', 1), ('Lepidotrigla cavillone', 1), ('Citharus linguatula', 1), ('Chelidonichthys obscurus', 1), ('Raja asterias', 1), ('Sphyraena sphyraena', 1), ('Scorpaena scrofa', 1), ('Eutrigla gurnardus', 1), ('Modiolus barbatus', 1), ('Varicorbula gibba', 1), ('Venus verrucosa', 1), ('Rissoa ventricosa', 1), ('Antalis vulgaris', 1), ('Gibbula ardens', 1), ('Rissoa guerinii', 1), ('Arcopella balaustina', 1), ('Monophorus perversus', 1), ('Gibberula philippii', 1), ('Rissoa variabilis', 1), ('Megastomia conoidea', 1), ('Lucinella divaricata', 1), ('Tritia incrassata', 1), ('Alvania cimex', 1), ('Striarca lactea', 1), ('Pitar rudis', 1), ('Venerupis geographica', 1), ('Tritia varicosa', 1), ('Cardites antiquatus', 1), ('Jujubinus exasperatus', 1), ('Rissoa monodonta', 1), ('Steromphala umbilicaris', 1), ('Granulina marginata', 1), ('Papillicardium papillosum', 1), ('Antalis inaequicostata', 1), ('Gouldia minima', 1), ('Rissoa membranacea', 1), ('Bulla striata', 1), ('Nucula nucleus', 1), ('Isara cornea', 1), ('Loripes orbiculatus', 1), ('Gastrana fragilis', 1), ('Moerella pulchella', 1), ('Steromphala divaricata', 7)) as v(s, r)
where p.nome = 'Siluripedio' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pinna rudis', 1), ('Coris julis', 1), ('Stramonita haemastoma', 1), ('Eriphia verrucosa', 1), ('Tripterygion tripteronotum', 1), ('Spongia officinalis', 1), ('Octopus vulgaris', 1), ('Labrus merula', 1), ('Gobius geniporus', 1), ('Pomatoschistus bathi', 3), ('Sabella spallanzanii', 1), ('Pelagia noctiluca', 1), ('Oedalechilus labeo', 1), ('Chromis chromis', 1), ('Sarpa salpa', 1)) as v(s, r)
where p.nome = 'Lo Scoglione' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Labrus merula', 1), ('Gobius geniporus', 1), ('Pomatoschistus bathi', 3), ('Pelagia noctiluca', 3), ('Paracyathus pulchellus', 1), ('Ophiacantha setosa', 1), ('Patella ferruginea', 1)) as v(s, r)
where p.nome = 'Punta dello Zenobito' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pennatula rubra', 1), ('Velella velella', 1), ('Stramonita haemastoma', 1)) as v(s, r)
where p.nome = 'Secca del Turco' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Pianosa · Boa SP 2' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Pianosa · Boa SP 3' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Coris julis', 1), ('Serranus scriba', 1), ('Diplodus vulgaris', 1), ('Diplodus sargus', 1), ('Oblada melanura', 1), ('Thalassoma pavo', 1), ('Chromis chromis', 1), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Pianosa · Boa SP 4' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Pianosa · Boa SP 5' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Pianosa · Boa SP 6' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Muraena helena', 2), ('Phorcus turbinatus', 1), ('Actinia mediterranea', 1), ('Percnon gibbesi', 1), ('Chromis chromis', 1), ('Thalassoma pavo', 1), ('Sarpa salpa', 1), ('Coris julis', 1), ('Oblada melanura', 1), ('Labrus merula', 1), ('Serranus scriba', 1), ('Cotylorhiza tuberculata', 1), ('Mitrella scripta', 1), ('Bolma rugosa', 1), ('Muricopsis cristata', 1), ('Diodora graeca', 1), ('Moerella donacina', 1), ('Jujubinus exasperatus', 1), ('Trivia arctica', 1), ('Clanculus corallinus', 1), ('Ctena decussata', 1), ('Jujubinus striatus', 1), ('Volvarina mitrella', 1), ('Emarginula octaviana', 1), ('Manupecten pesfelis', 1), ('Tritia incrassata', 1), ('Arcopella balaustina', 1), ('Emarginula huzardii', 1), ('Calliostoma laugieri', 1), ('Rissoina bruguieri', 1), ('Patella caerulea', 1), ('Emarginula sicula', 1), ('Clanculus jussieui', 1), ('Homalopoma sanguineum', 1), ('Venus verrucosa', 1), ('Mytilus galloprovincialis', 1), ('Spondylus gaederopus', 1), ('Diodora gibberula', 1), ('Bittium reticulatum', 1), ('Turritella turbona', 2), ('Nucula nucleus', 2), ('Haliotis tuberculata', 1), ('Tricolia tenuis', 1), ('Episcomitra cornicula', 1), ('Calyptraea chinensis', 2), ('Simnia spelta', 1), ('Papillicardium papillosum', 1), ('Clanculus cruciatus', 1), ('Lima lima', 1), ('Arca noae', 1), ('Flexopecten hyalinus', 1), ('Calliostoma conulus', 1), ('Talochlamys multistriata', 1), ('Limaria hians', 1), ('Laevicardium crassum', 2), ('Barbatia barbata', 1), ('Tricolia speciosa', 1), ('Cardita calyculata', 1), ('Glycymeris glycymeris', 1), ('Centrocardita aculeata', 1), ('Flexopecten flexuosus', 1), ('Laevicardium oblongum', 1), ('Tetrarca tetragona', 1), ('Clausinella fasciata', 1), ('Gari costulata', 1), ('Timoclea ovata', 1), ('Pseudofusus pulchellus', 1), ('Alvania cancellata', 1), ('Varicorbula gibba', 1), ('Similipecten similis', 1), ('Digitaria digitaria', 1), ('Acteon tornatilis', 1), ('Striarca lactea', 1)) as v(s, r)
where p.nome = 'Capo Stella' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Chromis chromis', 1), ('Dactylopterus volitans', 1), ('Mullus surmuletus', 1), ('Symphodus mediterraneus', 1), ('Sarpa salpa', 1), ('Xyrichtys novacula', 1), ('Oblada melanura', 1), ('Protula tubularia', 1), ('Barbatia barbata', 1), ('Velella velella', 1), ('Pelagia noctiluca', 27), ('Patella ulyssiponensis', 1), ('Petrosia ficiformis', 2), ('Ircinia variabilis', 1), ('Chondrosia reniformis', 1), ('Cotylorhiza tuberculata', 8), ('Actinia mediterranea', 1), ('Caretta caretta', 1), ('Rhizostoma pulmo', 1), ('Aequorea forskalea', 1), ('Carybdea marsupialis', 1)) as v(s, r)
where p.nome = 'Il Teschio' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 5), ('Aequorea forskalea', 1)) as v(s, r)
where p.nome = 'Relitto Bettolina (Elba)' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Thalassoma pavo', 1), ('Symphodus roissali', 2), ('Sabella spallanzanii', 1), ('Sarpa salpa', 1), ('Actinia mediterranea', 1), ('Octopus vulgaris', 1), ('Pelagia noctiluca', 2), ('Thysanoteuthis rhombus', 1), ('Evadne spinifera', 2), ('Cotylorhiza tuberculata', 2), ('Parthenopoides massena', 1), ('Xantho hydrophilus', 1), ('Porcellana platycheles', 1), ('Acanthonyx lunulatus', 1), ('Scyllarus arctus', 1), ('Sicyonia carinata', 1), ('Palaemon elegans', 1), ('Perarella schneideri', 1), ('Flabellina affinis', 1), ('Cratena peregrina', 1), ('Trapania maculata', 2), ('Rhyssoplax olivacea', 1), ('Galathea intermedia', 1), ('Donax venustus', 1), ('Sphaerechinus granularis', 1), ('Tripterygion tripteronotum', 1), ('Lucinella divaricata', 1), ('Jujubinus exasperatus', 3)) as v(s, r)
where p.nome = 'Capo di Fetovaia' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Thalassoma pavo', 1), ('Symphodus roissali', 2), ('Sabella spallanzanii', 1), ('Sarpa salpa', 1), ('Actinia mediterranea', 1), ('Octopus vulgaris', 1), ('Pelagia noctiluca', 1), ('Thysanoteuthis rhombus', 1), ('Evadne spinifera', 2), ('Cotylorhiza tuberculata', 2), ('Parthenopoides massena', 1), ('Xantho hydrophilus', 1), ('Porcellana platycheles', 1), ('Acanthonyx lunulatus', 1), ('Scyllarus arctus', 1), ('Sicyonia carinata', 1), ('Palaemon elegans', 1), ('Perarella schneideri', 1), ('Flabellina affinis', 1), ('Cratena peregrina', 1), ('Trapania maculata', 2), ('Rhyssoplax olivacea', 1), ('Galathea intermedia', 1), ('Donax venustus', 1), ('Sphaerechinus granularis', 1), ('Tripterygion tripteronotum', 1), ('Lucinella divaricata', 1), ('Jujubinus exasperatus', 3)) as v(s, r)
where p.nome = 'Secca di Fetovaia' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Thalassoma pavo', 1), ('Parablennius sanguinolentus', 2), ('Symphodus tinca', 1), ('Anemonia viridis', 1), ('Bothus podas', 1), ('Boops boops', 1), ('Coris julis', 2), ('Diplodus sargus', 2), ('Gobius incognitus', 1), ('Cotylorhiza tuberculata', 7), ('Diplodus vulgaris', 2), ('Eriphia verrucosa', 1), ('Serranus scriba', 2), ('Spicara maena', 1), ('Percnon gibbesi', 1), ('Ircinia oros', 1), ('Symphodus roissali', 1), ('Octopus vulgaris', 1), ('Diplodus puntazzo', 1), ('Sparus aurata', 1), ('Gobius niger', 2), ('Bugula neritina', 1), ('Rhizostoma pulmo', 4), ('Pelagia noctiluca', 28), ('Mnemiopsis leidyi', 1), ('Muraena helena', 1)) as v(s, r)
where p.nome = 'Secca della Torre' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Sepia officinalis', 1), ('Rhizostoma pulmo', 1), ('Pelagia noctiluca', 1)) as v(s, r)
where p.nome = 'Capo Nasuto' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pelagia noctiluca', 6), ('Pachygrapsus marmoratus', 1), ('Odostomella doliolum', 1), ('Papillicardium papillosum', 1), ('Venus nux', 1), ('Weinkauffia turgidula', 1), ('Lima lima', 1), ('Gouldia minima', 1), ('Williamia gussoni', 1)) as v(s, r)
where p.nome = 'Secca delle Piane Alte' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Arca noae', 1), ('Glycymeris pilosa', 1), ('Haliotis tuberculata', 1), ('Manupecten pesfelis', 1), ('Acanthocardia deshayesii', 1), ('Jujubinus exasperatus', 5)) as v(s, r)
where p.nome = 'Punta Finestra' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Rhizostoma pulmo', 1), ('Arca noae', 1), ('Glycymeris pilosa', 1), ('Haliotis tuberculata', 1), ('Manupecten pesfelis', 1), ('Acanthocardia deshayesii', 1), ('Jujubinus exasperatus', 5)) as v(s, r)
where p.nome = 'Zampa di Gatto' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 2), ('Pereionotus testudo', 2), ('Gammarella fucicola', 2), ('Callochiton doriae', 1), ('Acanthochitona fascicularis', 1), ('Thuridilla hopei', 1), ('Cotylorhiza tuberculata', 1), ('Jujubinus exasperatus', 8), ('Pelagia noctiluca', 1), ('Manzonia crassa', 1), ('Bolma rugosa', 1), ('Gibbula turbinoides', 1), ('Caecum subannulatum', 1), ('Homalopoma sanguineum', 1), ('Alvania pagodula', 1), ('Tricolia pullus', 1), ('Vitreolina philippi', 1), ('Omalogyra atomus', 1), ('Odostomella doliolum', 1), ('Gymnammodytes cicerelus', 1), ('Isara cornea', 2), ('Cyrillia linearis', 3), ('Jujubinus gravinae', 18), ('Calliostoma laugieri', 23), ('Calliostoma conulus', 2), ('Jujubinus striatus', 9)) as v(s, r)
where p.nome = 'Le Cerniette' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 2), ('Pereionotus testudo', 2), ('Gammarella fucicola', 2), ('Cotylorhiza tuberculata', 2), ('Thuridilla hopei', 3), ('Jujubinus exasperatus', 8), ('Pelagia noctiluca', 1), ('Manzonia crassa', 1), ('Bolma rugosa', 1), ('Gibbula turbinoides', 1), ('Caecum subannulatum', 1), ('Homalopoma sanguineum', 1), ('Alvania pagodula', 1), ('Tricolia pullus', 1), ('Vitreolina philippi', 1), ('Omalogyra atomus', 1), ('Odostomella doliolum', 1), ('Isara cornea', 2), ('Cyrillia linearis', 1), ('Jujubinus gravinae', 18), ('Calliostoma laugieri', 23), ('Calliostoma conulus', 2), ('Jujubinus striatus', 9)) as v(s, r)
where p.nome = 'Secca di Punta Secca' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Pseudoprotella phasma', 1), ('Phtisica marina', 2), ('Pereionotus testudo', 2), ('Gammarella fucicola', 2), ('Callochiton doriae', 1), ('Acanthochitona fascicularis', 1), ('Jujubinus exasperatus', 8), ('Pelagia noctiluca', 1), ('Manzonia crassa', 1), ('Bolma rugosa', 1), ('Gibbula turbinoides', 1), ('Caecum subannulatum', 1), ('Homalopoma sanguineum', 1), ('Alvania pagodula', 1), ('Tricolia pullus', 1), ('Vitreolina philippi', 1), ('Omalogyra atomus', 1), ('Odostomella doliolum', 1), ('Gymnammodytes cicerelus', 1), ('Isara cornea', 2), ('Cyrillia linearis', 3), ('Jujubinus gravinae', 18), ('Calliostoma laugieri', 23), ('Calliostoma conulus', 2), ('Jujubinus striatus', 9)) as v(s, r)
where p.nome = 'Cala delle Grotte (Cala del Lino)' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 1), ('Pereionotus testudo', 1), ('Gammarella fucicola', 1), ('Callochiton doriae', 1), ('Acanthochitona fascicularis', 1), ('Jujubinus exasperatus', 7), ('Pelagia noctiluca', 1), ('Manzonia crassa', 1), ('Bolma rugosa', 1), ('Gibbula turbinoides', 1), ('Caecum subannulatum', 1), ('Homalopoma sanguineum', 1), ('Alvania pagodula', 1), ('Tricolia pullus', 1), ('Vitreolina philippi', 1), ('Omalogyra atomus', 1), ('Odostomella doliolum', 1), ('Cyrillia linearis', 3), ('Jujubinus gravinae', 18), ('Calliostoma laugieri', 20), ('Calliostoma conulus', 2), ('Jujubinus striatus', 9)) as v(s, r)
where p.nome = 'Punta di Cala Ischiaiola' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 2), ('Pereionotus testudo', 2), ('Gammarella fucicola', 2), ('Callochiton doriae', 1), ('Acanthochitona fascicularis', 1), ('Jujubinus exasperatus', 8), ('Pelagia noctiluca', 1), ('Manzonia crassa', 1), ('Bolma rugosa', 1), ('Gibbula turbinoides', 1), ('Caecum subannulatum', 1), ('Homalopoma sanguineum', 1), ('Alvania pagodula', 1), ('Tricolia pullus', 1), ('Vitreolina philippi', 1), ('Omalogyra atomus', 1), ('Odostomella doliolum', 1), ('Gymnammodytes cicerelus', 1), ('Isara cornea', 2), ('Cyrillia linearis', 3), ('Jujubinus gravinae', 18), ('Calliostoma laugieri', 20), ('Calliostoma conulus', 2), ('Jujubinus striatus', 9)) as v(s, r)
where p.nome = 'Punta Scaletta' and p.regione = 'toscana'
on conflict do nothing;
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'gbif', v.r from punti_immersione p, (values ('Velella velella', 1), ('Pseudoprotella phasma', 1), ('Phtisica marina', 2), ('Pereionotus testudo', 2), ('Gammarella fucicola', 2), ('Thuridilla hopei', 3), ('Cotylorhiza tuberculata', 1), ('Jujubinus exasperatus', 8), ('Pelagia noctiluca', 1), ('Manzonia crassa', 1), ('Bolma rugosa', 1), ('Gibbula turbinoides', 1), ('Caecum subannulatum', 1), ('Homalopoma sanguineum', 1), ('Alvania pagodula', 1), ('Tricolia pullus', 1), ('Vitreolina philippi', 1), ('Omalogyra atomus', 1), ('Odostomella doliolum', 1), ('Isara cornea', 2), ('Cyrillia linearis', 1), ('Jujubinus gravinae', 18), ('Calliostoma laugieri', 23), ('Calliostoma conulus', 2), ('Jujubinus striatus', 9)) as v(s, r)
where p.nome = 'Punta San Francesco' and p.regione = 'toscana'
on conflict do nothing;

-- Nudibranchi del Conero (Nudi Pixel): posizione generica sulla costa, quindi valgono per tutti i punti del Conero.
insert into punti_specie_base (punto_id, specie_id, fonte, record)
select p.id, v.s, 'nudipixel', v.r from punti_immersione p, (values ('Dendrodoris limbata', 7), ('Felimare villafranca', 10), ('Geitodoris portmanni', 2), ('Idaliadoris depressa', 3), ('Paradoris indecora', 8), ('Felimida luteorosea', 7), ('Doris pseudoargus', 2), ('Jorunna tomentosa', 3), ('Discodoris stellifera', 4), ('Edmundsella pedata', 6), ('Idaliadoris neapolitana', 4), ('Coryphella lineata', 2), ('Cratena peregrina', 8), ('Favorinus branchialis', 3), ('Flabellina affinis', 9), ('Rostanga rubra', 3), ('Spurilla neapolitana', 4), ('Aeolidiella alderi', 5), ('Limacia clavigera', 3), ('Facelina rubrovittata', 1), ('Felimare gasconi', 1)) as v(s, r)
where p.regione = 'marche' and p.nome in ('Secca del Casello', 'Sassi Neri', 'Le Due Sorelle', 'Relitto del Potho', 'Secca della Madonna', 'I Rigoni', 'Secca dell''Ospedale', 'Cava Davanzali', 'Scoglio della Vela', 'Il Trave', 'Torre di Portonovo', 'Secca dei Bianconi', 'Relitto Nicole', 'Relitto delle Fave')
on conflict do nothing;
