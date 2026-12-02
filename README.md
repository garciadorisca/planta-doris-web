# Preguntas de la planta (Doris)

Página estática de https://planta.dorisgarcia.com/. Netlify la publica desde `main` (sin build, carpeta raíz).

- Pide correo y contraseña (Supabase Auth). Solo entran dos usuarios; los permisos están en el balde `planta-doris`.
- Aquí no hay preguntas ni fotos: la página las baja del balde privado después de entrar.
- No editar a mano: la genera `scripts/hoja_medicion.py` del proyecto `recuperadora-doris-garcia`.
