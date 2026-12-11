// Registers and releases browser glass surfaces for the scene renderer.
let sceneWatch;

export function registerGlassScene(node) {
  sceneWatch?.disconnect();
  if (!node) return;

  function connect() {
    const url = node.querySelector("img")?.src;
    if (!url) return false;
    sceneWatch?.disconnect();
    const { body, documentElement } = node.ownerDocument;
    documentElement.dataset.glassImage = url;
    body.style.setProperty("--classroom-scene-image", `url("${url}")`);

    require("../../../web/effects/glass-scene");
    require("../../../web/effects/glass-optics");
    return true;
  }

  if (connect()) return;
  sceneWatch = new MutationObserver(connect);
  sceneWatch.observe(node, { childList: true, subtree: true });
}
