# Vehículo activo

Controles muestra el vehículo de la telemetría, no el del historial. El visor se carga bajo demanda, usa recursos locales y permite girar con el dedo o el ratón. Cabeceo y alabeo son aproximaciones a partir del ascenso, la velocidad y los cambios de rumbo, no instrumentos de actitud.

Los 158 modelos en `client/public/holograms/` proceden de `models/holo/` de Spooner Systems Beta 0.1.28 (`7a8cc87`), con autorización personal comunicada por el propietario de este fork. Los vehículos originales pertenecen a Cloud Imperium. Se ha reducido la geometría para esta pantalla; el visor y los materiales son propios. `client/src/assets/holograms.json` enumera las clases disponibles; las variantes sin modelo específico pueden usar el de su clase base.
