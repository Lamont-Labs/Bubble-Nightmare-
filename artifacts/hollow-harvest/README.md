# The Hollow Harvest — The Farmstead

A standalone Babylon.js action-adventure prototype. Walk the pumpkin rows, circle the old barn, and follow the lantern path to the stone well.

- Goal: gather three lost embers near the pumpkin row, barn, and stone well, then light the family hearth. When the Hollow Warden strikes, move out of the marked circle. Land three casts while its ward is open. If your guard breaks, the embers stay collected and you can relight the hearth.
- The family includes Dad with a horned mask, straw-haired Mom, and the rabbit- and pig-masked teens. Walk close to hear each one; their lines change when the hearth is ready and when the Farmstead is cleared.
- A small arrow and distance point toward the nearest uncollected ember and update as you move.
- Desktop: WASD or arrows to move, drag to look, Q/E to orbit, Shift to sprint, F to interact or cast, H for help.
- Touch: hold the left joystick to move, drag the field to look, and tap the nearby interaction or cast prompt. Two fingers can operate both controls at once.
- WebGL is the default. Optional WebGPU falls back to WebGL if adapter creation or initialization fails. FPS and frame duration are sampled from the running render loop.
- Position and camera angle autosave to `hollow-harvest:foundation:v1`; collected embers use `hollow-harvest:progress:v1`. Farmstead victory uses `hollow-harvest:farmstead-cleared:v1`; unfinished attempts restart from the hearth on reload. Renderer preference uses `hollow-harvest:renderer`. These separate keys never touch Bubble Nightmare.

From the workspace root, install with `pnpm install --frozen-lockfile`, then:

```sh
pnpm --filter @workspace/hollow-harvest run typecheck
pnpm --filter @workspace/hollow-harvest run dev
pnpm --filter @workspace/hollow-harvest run build
pnpm --filter @workspace/hollow-harvest run serve
```

The static output is `artifacts/hollow-harvest/dist/public`. The default build uses relative asset URLs; Replit supplies the `/hollow-harvest/` base path for its preview and build. Serve the output over HTTP(S), not `file://`. No API server is required. This is not an APK project.

Run the encounter logic tests from this package with Node 24: `node --test tests/*.test.mjs`.
