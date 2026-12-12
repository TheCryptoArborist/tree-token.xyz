# Native background recovery check

This local test opens only the isolated tournament diagnostic payload. It does
not publish a preview or change production. Use the existing pinned Playwright
installation and Chromium; no dependency upgrades are required.

Run a separate X display with a window manager. The test environment provided
Xorg, the dummy video driver and xfwm4; the shared desktop is not required.
For example, run each long-lived process in its own terminal:

```sh
/usr/lib/xorg/Xorg :91 -config "$PWD/scripts/canopy-crown/test-display.conf" -logfile /tmp/canopy-xorg.log -noreset -nolisten tcp
```

```sh
mkdir -p /tmp/canopy-xdg/config /tmp/canopy-xdg/cache /tmp/canopy-xdg/runtime
DISPLAY=:91 XDG_CONFIG_HOME=/tmp/canopy-xdg/config XDG_CACHE_HOME=/tmp/canopy-xdg/cache XDG_RUNTIME_DIR=/tmp/canopy-xdg/runtime dbus-run-session -- xfwm4 --compositor=off
```

Run the capture with `PLAYWRIGHT_MODULE` pointing to the installed module:

```sh
DISPLAY=:91 node scripts/canopy-crown/capture-background-probe.mjs
node scripts/canopy-crown/compare-fixed-browser-probe.mjs background
```

Stop only these test display/window-manager processes when finished. Capture
artifacts are under ignored `release/canopy-fixed-probe/`. Regression tests use a
compressed immutable trace instead of requiring a display server.

## Why this has a separate runner

Playwright enables focus emulation on its own Chromium debugging session.
Disabling it on an additional CDP session did not remove that override: the page
remained visible despite native focus loss/minimization. The runner transforms
that single Playwright call in memory, with an exact anchor check, before loading
the capture. It does not modify installed dependency files. An unrecognized
Playwright version fails rather than silently bypassing the check. Background
throttling suppression flags are also removed for this scenario.

The capture uses another browser page and native window minimize/restore. It
requires browser-generated trusted hidden and visible events, asserts a frozen
simulation tick while hidden for 1.5 seconds, checks that 300 ms back in view does
not auto-resume, clicks Resume and checks released firing/movement keys. Derived
replay compares gameplay state and the terminal result without accepting browser
clock values as scheduling authority.

This covers desktop Chromium background recovery. It does not establish mobile
OS suspension, long-duration throttling, WebGL context loss, browser crashes,
controller/touch cancellation, or complete tournament gameplay parity. Inspect
the recorded renderer before applying conclusions to another rendering mode.
