// Shader warm-up for browsers without KHR_parallel_shader_compile (Firefox). There, three.js's usual path compiles and
// links every program one after the other, each blocking the page (~0.2–0.6 s on a modest GPU: seconds for the whole
// store). But Firefox's GPU process does compile in the background, in parallel, as long as nobody asks for a result
// early: asking for one makes it finish that program on its own first. So: start every compile at once, give the GPU
// process a moment while the loader spins, then collect the results (mostly done by then) — a fraction of the time,
// and the store appears complete, not piece by piece.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** @param targets render targets the scene is drawn into (null = the screen): a program is compiled for each */
export async function warmUp({ renderer, scene, camera, targets }) {
  const prev = renderer.getRenderTarget();
  for (const t of targets) {
    renderer.setRenderTarget(t);
    renderer.compile(scene, camera); // only starts the compiles: nothing here waits for them
  }
  renderer.setRenderTarget(prev);

  const programs = new Set();
  scene.traverse((o) => {
    if (o.material) for (const m of [].concat(o.material)) renderer.properties.get(m).programs?.forEach((p) => programs.add(p));
  });

  await sleep(500);
  for (const p of programs) {
    const t = performance.now();
    p.getUniforms(); // waits for this program if it is not linked yet
    if (performance.now() - t > 40) await sleep(80); // the GPU process is still busy: give it room, not questions
  }
}
