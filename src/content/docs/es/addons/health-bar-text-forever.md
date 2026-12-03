---
title: "Health Bar Text Forever"
description: "Texto de salud y poder siempre visible en jugador, objetivo, foco y su objetivo."
addon: hb
sidebar:
  order: 4
---

## Capturas

![Vida y poder, siempre a la vista](/images/addons/health-bar-text-forever/vida-barra-png-cc44f6.webp)

![Elige cómo se ve cada número](/images/addons/health-bar-text-forever/menu-vida1-png-1bd231.webp)

![Cada marco, con sus propios ajustes](/images/addons/health-bar-text-forever/menu-vida2-png-ae7fa2.webp)

## Qué hace

Por defecto, WoW Forever solo muestra los números de vida y poder al pasar el ratón por la barra. **Health Bar Text Forever** los mantiene siempre visibles en los marcos del **jugador**, la **mascota / esbirro**, el **objetivo**, el **objetivo del objetivo**, el **foco** y el **objetivo del foco**. Para cada marco y barra (vida y poder) eliges qué se muestra y dónde.

| Texto | Ejemplo |
|---|---|
| **Valor** | `1.203 / 1.500` |
| **Valor abreviado** | `13mil / 14mil` (`999 / 1mil` por debajo de 1.000) |
| **Solo el valor actual** | `1.203` o `13mil`, sin el máximo |
| **Porcentaje** | `86%` |

El valor y el porcentaje van cada uno donde quieras: **izquierda**, **centro** o **derecha** dentro de la barra, o **justo fuera** de ella por cualquiera de los dos lados. En el mismo sitio comparten línea (`86% 1.203 / 1.500`); separados nunca se pisan (`86%` a la izquierda, `1.203 / 1.500` a la derecha).

## Funciones

- Vida y poder (maná, ira, energía...) siempre visibles en los marcos del jugador, la mascota / esbirro, el objetivo, el objetivo del objetivo, el foco y el objetivo del foco.
- Solo al pasar el ratón, por marco: oculta el texto hasta que pases por la barra, con su formato y posición.
- Cada marco se activa o desactiva por separado: desactivado, vuelve al comportamiento de Blizzard.
- Por marco y por barra: valor (completo, abreviado, solo el actual u oculto), porcentaje (sí o no) y la posición de cada uno: izquierda, centro, derecha, fuera a la izquierda o fuera a la derecha.
- Por marco y por barra: la fuente de sus textos. La lista tiene las fuentes del juego, Goodmountain (incluida) y las que añadan otros addons con LibSharedMedia (SharedMedia, Details, ElvUI...), cada una escrita con su propio aspecto, y su tamaño.
- **Aplicar a...**: copia los ajustes de un marco en los marcos que marques, de un clic.
- Texto opcional en las barras de poder (activado por defecto). Si lo desactivas, esas barras vuelven al comportamiento de Blizzard.
- El texto se oculta cuando no hay unidad o está muerta, así nunca tapa el "Muerto" del propio juego.
- Ligero, sin librerías. Los ajustes están en el panel del propio juego: **Opciones → AddOns**.

## Uso

- `/htf` abre los ajustes.
- **Opciones → AddOns → Health Bar Text Forever → General**: eliges un marco, lo activas o desactivas y configuras sus barras de vida y de poder; además, "Mostrar en las barras de poder".

## Instalación

Instálalo con la app de CurseForge, la de Wago o WowUp, que lo mantienen actualizado, o a mano:

1. Descarga el zip de la [última release](https://github.com/Pirson-s-Addons/HealthBarTextForever/releases/latest).
2. Extrae la carpeta `HealthBarTextForever` en `World of Warcraft/_forever_/Interface/AddOns/`.
3. Reinicia el juego y activa el addon.

Solo se carga en WoW Forever: su único `.toc` es `HealthBarTextForever_Camelot.toc` (`Camelot` es el game type de Forever), así que ningún otro cliente lo muestra.

## Notas

En WoW Forever la vida y el poder son **valores secretos** para los addons en combate: se pueden mostrar, pero no usar en cálculos. Este addon no hace ninguna cuenta con ellos: el porcentaje lo da el propio juego (`UnitHealthPercent` / `UnitPowerPercent`) y los números solo se formatean para mostrarlos.

**Autor**: Pirson · [GitHub](https://github.com/Pirson-s-Addons) · [CurseForge](https://www.curseforge.com/members/pirson/projects) · Licencia MIT
