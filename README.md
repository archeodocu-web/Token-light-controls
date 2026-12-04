# Token Light Controls — Classic Light 0.3.0

A standalone Foundry VTT V14 module with a compact Light panel and a Torch-style flame button in the Token HUD. The flame button appears when you right-click a token and is placed at the top of the left HUD column.

## Included

- Flame button in the Token HUD (right-click a token).
- The HUD flame button toggles the torch for that individual token.
- The previous light configuration of that exact placed token is saved and restored when the torch is switched off. It does **not** restore the Actor's Prototype Token configuration.
- Flame button in the Token scene controls to open the full panel.
- Multi-selection: apply one light setup to all currently selected tokens.
- Quick **Fackel an/aus** and **Licht aus** actions in the panel.
- Quick profiles: Fackel, Laterne, Kerze and Lichtzauber.
- Light enabled/disabled, bright radius, dim radius, color, cone angle, animation type, animation speed and intensity.
- Draggable panel; no external libraries or templates required.

## Install

1. Disable and remove the previous `token-light-controls` folder.
2. You may disable the separate `Torch` module; this version supplies its own Token HUD flame button.
3. Extract this ZIP so the folder structure is `Data/modules/token-light-controls/module.json`.
4. Restart Foundry VTT.
5. Enable **Token Light Controls — Classic Light** in Add-on Modules.
6. Right-click a token: the flame button appears at the top of the left side of the Token HUD. Click it to toggle the torch.

## Notes

- Targets Foundry VTT V14 (manifest verified for 14.369).
- The module changes native Token `light` data. It does not alter token vision/sight settings.
- The per-token backup is stored in this module's flags and is restored when the HUD flame button or panel quick action turns the torch off.
- Applying custom panel settings intentionally replaces the stored torch backup for those tokens, because the new settings become their current light configuration.
- If a token cannot be updated, verify that the current user has permission to update it. Failures are reported in Foundry notifications and the console.

## Test status

The JavaScript syntax, manifest JSON and ZIP layout are validated locally. This package has not been run inside a live Foundry VTT world, so the Token HUD DOM placement and live permission interactions still need testing in your installation. Test on a duplicate scene/world first.
