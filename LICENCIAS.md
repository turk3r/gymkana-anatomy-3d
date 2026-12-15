# Licencias y atribución

## Modelo de cabeza y cuello y vistas anatómicas fijas

- Obra fuente **Z-Anatomy, Models of human anatomy**, del equipo de Z-Anatomy. [Repositorio](https://github.com/Z-Anatomy/Models-of-human-anatomy) · [Versión del archivo fuente](https://github.com/Z-Anatomy/Models-of-human-anatomy/blob/9a4ec0a5c449c1594404eb8cf37634cb29e43379/Z-Anatomy.zip) · [Licencia del proyecto](https://github.com/Z-Anatomy/Models-of-human-anatomy/blob/master/License.txt)
- Material derivado distribuido en **CC BY-SA 4.0**. Incluye `assets/atlas.glb` y doce láminas WebP a color derivadas del atlas. Se seleccionaron objetos de cabeza y cuello, se convirtieron las curvas de origen a mallas, se redujeron caras donde correspondía, se asignaron materiales de color y se exportó glTF. Las láminas fijan ángulos de cámara y agregan puntos de identificación en una capa HTML. [Texto legal CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/legalcode)
- Atribución al material de origen de Z-Anatomy, **BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International**. La licencia vigente de los datos descargables de BodyParts3D es CC BY 4.0. Se estudiaron ambas opciones y se utilizó Z-Anatomy por la organización anatómica por pieza y porque su modelo contiene los cinco sistemas solicitados en una misma referencia espacial. [Licencia de BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) · [Aviso sobre encabezados antiguos](https://dbarchive.biosciencedbc.jp/update_histories/180)
- El inventario técnico por objeto y número de caras se incluye en `app/data/mallas.json`. Los nombres seleccionados y la adaptación con Blender 4.3 están en `tools/seleccion-z.tsv` y `tools/exportar_atlas.py`.

## Láminas históricas

Figuras de **Henry Vandyke Carter**, publicadas en Henry Gray, *Anatomy of the Human Body*, edición estadounidense de 1918. Dominio público. Conversión local a WebP y puntos en español. El crédito de la copia sin rótulos de la fig. 193 se enlaza por separado.

| Archivo en la app | Figura y origen |
|---|---|
| `base-craneo.webp` | Fig. 193, hemibase superior. Recorte de la copia sin rótulos. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gray193_notext.png) · [Lámina de cotejo](https://commons.wikimedia.org/wiki/File:Gray193.png) |
| `mejilla.webp` | Fig. 380, buccinador y mejilla. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gray380.png) |
| `orbita.webp` | Fig. 777, nervios de la órbita. [Edición de Gray digitalizada](https://anatomie.cosminpopa.ro/figs/777.png) |
| `v2-grabado.webp` | Fig. 779, ramas de V2. [Edición de Gray digitalizada](https://anatomie.cosminpopa.ro/figs/779.png) |
| `v3-grabado.webp` | Fig. 782, ramas de V3. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gray782.png) |

## Código y material del curso

- **Three.js r180**, Copyright © Three.js Authors, licencia MIT. Los módulos se distribuyen localmente con su aviso en `app/vendor/LICENSE`. Las rutas de importación de los módulos auxiliares se adaptaron para servirlos sin un empaquetador. [Código fuente y licencia](https://github.com/mrdoob/three.js/tree/r180)
- Las fichas, enunciados, esquemas de relaciones y código de la aplicación se elaboraron para esta entrega. Las descripciones de terceros se citan como referencias, con redacción propia para el estudio. La interfaz utiliza fuentes del sistema.
- El PDF docente aportado sirvió para inventariar y contrastar las estructuras. Como no constaba una licencia de redistribución de sus fotografías de disección, se usaron ilustraciones abiertas y vistas derivadas debidamente acreditadas.
