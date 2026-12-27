# Android (Capacitor) — PianoMentor AI

Proyecto Android nativo generado con **Capacitor 9.2.1** dentro de `frontend/`. La app
empaqueta el frontend en `webDir: out` y lo sirve en el WebView local con origen
`https://localhost`.

- **App ID:** `com.androsdev.pianomentoria.app`
- **Nombre:** `PianoMentor AI`
- **Versión:** `1.0.0` (`versionCode 1`)
- **Orientación:** bloqueada en horizontal (`sensorLandscape`)
- **SDK:** `minSdk 26`, `compileSdk 37`, `targetSdk 37`
- **Toolchain:** AGP 9.4.1 + Gradle 9.8.2 + JDK 21 (Capacitor 9 y AGP 9 compilan con `source/target 21`)

## Requisitos de la máquina de build

- Node.js 24+ y npm (el proyecto usa Node 24).
- JDK 21. En este equipo: `C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot`.
  El `JAVA_HOME` global actual apunta a un JDK 17 inexistente; hay que definirlo por sesión
  (o corregirlo) antes de compilar:
  ```powershell
  $env:JAVA_HOME = "C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot"
  ```
- Android SDK con `platforms;android-37.0` y `build-tools;37.0.0` en `E:\Android\android-sdk`
  (`ANDROID_HOME`/`ANDROID_SDK_ROOT`; `android/local.properties` está git-ignorado y apunta al SDK).
- `adb` (platform-tools) en el PATH.
- Móvil Android real con **Depuración USB** activada para instalar y verificar.

## Assets de icono y splash

Los PNG fuente viven en `frontend/assets/` y se generan desde
`frontend/public/assets/icons/Logo.svg`:

```powershell
npm run mobile:assets
npx capacitor-assets generate --android
```

`npx capacitor-assets generate --android` regenera los mipmaps y splash en
`android/app/src/main/res/`.

## Compilar y sincronizar

Desde `frontend/`:

```powershell
npm run android:sync
```

Esto copia `out/` al proyecto Android y actualiza los plugins de Capacitor. Después,
build debug:

```powershell
$env:JAVA_HOME = "C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot"
$env:ANDROID_HOME = "E:\Android\android-sdk"
cd android
.\gradlew.bat assembleDebug
```

APK resultante: `android/app/build/outputs/apk/debug/app-debug.apk`.

> Nota M-001.1: de momento `out/` contiene una página placeholder del spike. El build
> real del frontend con `output: "export"` llega en M-001.2 (`build:android`).

## Instalar y verificar por USB (ADB)

Con el móvil conectado por cable de datos y la depuración USB activa (aceptar el diálogo
RSA la primera vez):

```powershell
adb devices -l
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.androsdev.pianomentoria.app/.MainActivity
```

Verificación:

```powershell
adb shell dumpsys package com.androsdev.pianomentoria.app | Select-String versionName
adb exec-out screencap -p > captura.png
adb logcat --pid=$(adb shell pidof -s com.androsdev.pianomentoria.app)
```

Si `adb devices` no lista el dispositivo: revisar cable de datos, modo de conexión USB y
la autorización de depuración RSA en el móvil.
