# Preguntas de la planta (Doris)

Página estática de https://planta.dorisgarcia.com/. Netlify la publica desde `main` (sin build, carpeta raíz).

- Pide correo y contraseña (Supabase Auth). Solo entran dos usuarios; los permisos están en el balde `planta-doris`.
- Aquí no hay preguntas ni fotos: la página las baja del balde privado después de entrar.
- No editar a mano: la genera `scripts/hoja_medicion.py` del proyecto `recuperadora-doris-garcia`.

## Cómo se publica
1. jorgem617 (colaborador) sube una rama y abre un pull request. Nunca empuja directo a `main`.
2. Jorge entra a GitHub como **garciadorisca**, revisa y fusiona con **«Create a merge commit»** (no «Squash»): el commit de la fusión queda a nombre de garciadorisca y Netlify lo acepta.
3. Netlify publica `main` en planta.dorisgarcia.com.

`model-viewer-umd.min.js` es el visor 3D de Google (model-viewer 4.4.0, licencia Apache-2.0), copiado sin cambios.
