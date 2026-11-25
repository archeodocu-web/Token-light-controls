# Token Light Controls — Classic Light 0.2.0

A standalone Foundry VTT V14 module that adds a flame button to the Token scene controls and opens a compact Light panel.

## Included

- Flame icon in the Token scene controls.
- Multi-selection: apply one light setup to all currently selected tokens.
- Quick **Fackel an/aus** action.
- When the quick torch is enabled, the token's existing light configuration is saved in a token flag and restored when the torch is switched off.
- Quick profiles: Fackel, Laterne, Kerze and Lichtzauber.
- Light enabled/disabled, bright radius, dim radius, color, cone angle, animation type, animation speed and intensity.
- Draggable panel; no external libraries or templates required.

## Install

1. Close Foundry or disable the previous `token-light-controls` module.
2. Extract the ZIP so the folder structure is `Data/modules/token-light-controls/module.json`.
3. Remove the old `token-light-controls` folder before copying this version. Do not put the new folder inside the old one.
4. Restart Foundry VTT.
5. Enable **Token Light Controls — Classic Light** in Add-on Modules.
6. Select one or more tokens on a scene and click the flame icon in the Token scene controls.

## Notes

- Targets Foundry VTT V14. The scene-control registration follows the V14 `controls.tokens.tools` record and `SceneControlTool.onChange` API.
- The module changes native token `light` data. It does not alter token vision/sight settings.
- The quick torch backup is stored on each token under this module's flags. Use the panel's **Fackel aus** action to restore it. A manual **Auf Auswahl anwenden** replaces the quick-torch backup for those tokens.
- If some tokens cannot be updated, verify that the current user has permission to update them. Failed token updates are reported in the panel and Foundry notifications.

## Test status

The JavaScript syntax, manifest JSON and ZIP layout are validated locally. This package has not been run inside a live Foundry VTT world, so live UI behavior and permission interactions still need testing in your installation. Test on a duplicate scene/world first.
