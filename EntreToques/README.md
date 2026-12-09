# EntreToques 🏐

**Mide el tiempo de tu armado. Del toque del armador al remate o al cruce de la antena, 100 % offline y desde tu móvil.**

![Pantalla principal de EntreToques](imagen1.png)

## ¿Qué es EntreToques?

**EntreToques** es una aplicación móvil nativa para Android diseñada para analizar videos de jugadas de voleibol de forma totalmente local en el dispositivo. Detecta automáticamente la posición del balón cuadro a cuadro, traza su trayectoria parabólica y calcula el tiempo exacto del armado (desde el contacto del armador hasta el remate o cruce de antena), entregando además los fotogramas clave de cada contacto.

## ¿Por qué se hizo esta idea y no otra?

En los entrenamientos y partidos de voleibol, medir el *tempo* ofensivo (la velocidad de un pase rápido, un primer tiempo o un armado alto) suele depender de apreciaciones subjetivas o herramientas de escritorio costosas que requieren conexión a internet y configuración compleja.

Se eligió desarrollar **EntreToques** porque resuelve una necesidad concreta directamente en cancha: permite a jugadores y entrenadores grabar una jugada con su teléfono, importarla y obtener métricas objetivas en segundos, garantizando privacidad y funcionamiento sin señal dentro de cualquier gimnasio al guardar cuentas, videos y resultados localmente en el teléfono.

---

## Prerrequisitos

### Para usuarios (Instalación)
* Dispositivo con **Android 8.0 (API 26) o superior**.
* Permiso para instalar aplicaciones desde orígenes desconocidos (al instalar el archivo `.apk` directamente).

### Para desarrolladores (Compilación)
* **JDK 17** o superior.
* **Android SDK** y **Gradle** (incluido mediante `gradlew` en el proyecto).
* **Flutter SDK** (canal estable) y **Python 3.10+** (para compilar y empaquetar la interfaz web en `ui/`).
* **Node.js 18+** (opcional, para ejecutar las pruebas automatizadas de vuelo en `tests/`).

---

## Cómo instalarla (Android)

1. Descarga el instalador más reciente desde los Releases del repositorio:
   `https://github.com/Eliias1177/EntreToques/releases/latest/download/EntreToques.apk`
2. Abre el archivo `EntreToques.apk` desde la barra de notificaciones o el gestor de archivos de tu teléfono Android.
3. Si el sistema lo solicita, activa **"Permitir desde esta fuente"** y confirma la instalación.

---

## ¿Cómo funciona?

1. **Acceso local:** El usuario inicia sesión o crea una cuenta local; tanto los perfiles como los videos analizados se almacenan directamente en el dispositivo.
2. **Selección de clip (`Mis análisis`):** Se importa desde la galería un clip corto donde se observen el balón, el armador y el final de la jugada.
3. **Decodificación cuadro a cuadro:** El motor interno (`decode.mjs` + `mp4box`) extrae los fotogramas respetando los FPS originales del video e incorpora controles de navegación precisa (`-33 ms` / `+33 ms`).
4. **Rastreo por visión artificial local:**
   * **Detección del balón:** El modelo ONNX (`vball.onnx`) ejecutado sobre ONNX Runtime WebAssembly localiza el balón en cada fotograma (señalado con un indicador naranja).
   * **Estimación de pose:** TensorFlow.js con PoseNet identifica la posición de los jugadores para validar contactos cercanos.
5. **Cálculo de tiempo de armado y fotogramas clave:** Los módulos de física y óptica (`flights.mjs`, `optics.mjs`, `events.mjs`) reconstruyen la curva de vuelo, detectan los cambios bruscos de dirección, calculan el tiempo total de armado (ej. `≈ 1.70 s`) y extraen las miniaturas exactas del **posible toque del armador** y el **posible remate**.

---

## Stack Tecnológico

### Aplicación y Motor de Análisis
* **Contenedor Nativo:** Android SDK en **Java** (`MainActivity.java`) con puente nativo de almacenamiento y WebView acelerado.
* **Interfaz de Usuario (UI):** **Flutter** (Dart) compilado a Web con CanvasKit (`ui/lib/`).
* **Visión Artificial e Inferencia:** **ONNX Runtime Web** (`vball.onnx` / VballNet) y **TensorFlow.js + PoseNet** ejecutados mediante WebAssembly (`SIMD` / multi-hilo).
* **Procesamiento de Video y Trayectorias:** **MP4Box.js** y módulos ES (`analyze.mjs`, `flights.mjs`, `events.mjs`, `optics.mjs`).

### Desarrollo, Construcción y Pruebas
* **Build System:** Gradle (`build.gradle`) y scripts de empaquetado en Python (`ui/tool/build_ui.py`) y Batch (`Preparar.cmd`).
* **Testing:** Node.js con clips de prueba y telemetría JSON (`tests/clips.mjs`, `tests/flights.mjs`).
* **CI/CD:** GitHub Actions para compilación y publicación automática de releases en cada *push* a `main`.

---

## Cómo desarrollar y compilar la app

### 1. Clonar el repositorio
```bash
git clone [https://github.com/Eliias1177/EntreToques.git](https://github.com/Eliias1177/EntreToques.git)
cd EntreToques/EntreToques
```

### 2. Reconstruir la interfaz (Flutter UI)
Si realizas cambios dentro de `EntreToques/ui/lib/`, regenera los assets web antes de compilar el APK:
```bash
cd ui
flutter pub get
python tool/build_ui.py
cd ..
```
*(En Windows también puedes ejecutar `Preparar.cmd` desde la carpeta `EntreToques/`).*

### 3. Compilar el APK desde terminal
```bash
./gradlew assembleRelease
```
El paquete compilado se generará en `EntreToques/app/build/outputs/apk/release/`.

### 4. Ejecutar pruebas de trayectoria
Para validar la detección de parábolas y tiempos con los fixtures incluidos:
```bash
node tests/flights.mjs
node tests/clips.mjs
```

---

## Capturas de la aplicación

| Mis análisis e historial | Localización del balón | Trayectoria y tiempo de armado | Fotogramas de contacto (S1) |
| :---: | :---: | :---: | :---: |
| ![Mis análisis](imagen2.png) | ![Detección del balón](imagen3.png) | ![Tiempo de armado](imagen4.png) | ![Fotogramas S1](imagen5.png) |
