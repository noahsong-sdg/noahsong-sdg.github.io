---
title: Projects
---

### current

<div class="project-stack">
  <section class="project-card has-art has-drawer">
    <button class="art-toggle" type="button" aria-expanded="true" aria-controls="atom-studies" aria-label="Show the ten Atom Planetarium studies">
      <pre class="project-art" data-art="tokamak" aria-hidden="true">{{ art.tokamak }}</pre>
    </button>
    <div class="project-body">
      <h3><a href="https://atom-planetarium.pages.dev/">Atom Planetarium</a> <span class="project-year">(<a href="https://github.com/noahsong-sdg/steezy-physics-sims">code</a>)</span></h3>
      <p>toy projects on physics products w immeasurable steeze</p>
      <button class="drawer-hint" type="button" aria-expanded="true" aria-controls="atom-studies">like what? <span aria-hidden="true">&darr;</span></button>
    </div>
    <div class="project-drawer" id="atom-studies">
      <a class="drawer-row" style="--i: 0" href="https://atom-planetarium.pages.dev/marathon">
        <pre class="project-art sub-art" data-art="centrifuge" aria-hidden="true">{{ art.centrifuge }}</pre>
        <strong class="drawer-title">Marathon Plasma Centrifuge</strong>
      </a>
      <a class="drawer-row" style="--i: 1" href="https://atom-planetarium.pages.dev/marathon?machine=source">
        <pre class="project-art sub-art" data-art="beamTarget" aria-hidden="true">{{ art.beamTarget }}</pre>
        <strong class="drawer-title">Marathon D&ndash;T Beam Target</strong>
      </a>
      <a class="drawer-row" style="--i: 2" href="https://atom-planetarium.pages.dev/smes">
        <pre class="project-art sub-art" data-art="smes" aria-hidden="true">{{ art.smes }}</pre>
        <strong class="drawer-title">SMES</strong>
      </a>
      <a class="drawer-row" style="--i: 3" href="https://atom-planetarium.pages.dev/xlight">
        <pre class="project-art sub-art" data-art="xlight" aria-hidden="true">{{ art.xlight }}</pre>
        <strong class="drawer-title">xLight EUV FEL</strong>
      </a>
      <a class="drawer-row" style="--i: 4" href="https://atom-planetarium.pages.dev/antares">
        <pre class="project-art sub-art" data-art="antares" aria-hidden="true">{{ art.antares }}</pre>
        <strong class="drawer-title">Antares Microreactor</strong>
      </a>
      <a class="drawer-row" style="--i: 5" href="https://atom-planetarium.pages.dev/beam-fusion">
        <pre class="project-art sub-art" data-art="beamFusion" aria-hidden="true">{{ art.beamFusion }}</pre>
        <strong class="drawer-title">Beam-Driven Fusion</strong>
      </a>
      <a class="drawer-row" style="--i: 6" href="https://atom-planetarium.pages.dev/zenno">
        <pre class="project-art sub-art" data-art="zenno" aria-hidden="true">{{ art.zenno }}</pre>
        <strong class="drawer-title">Zenno Z01 Supertorquer</strong>
      </a>
      <a class="drawer-row" style="--i: 7" href="https://atom-planetarium.pages.dev/spinor">
        <pre class="project-art sub-art" data-art="spinor" aria-hidden="true">{{ art.spinor }}</pre>
        <strong class="drawer-title">Spinor MagFab SMES</strong>
      </a>
      <a class="drawer-row" style="--i: 8" href="https://atom-planetarium.pages.dev/maritime">
        <pre class="project-art sub-art" data-art="maritime" aria-hidden="true">{{ art.maritime }}</pre>
        <strong class="drawer-title">Maritime Yinsen Tokamak</strong>
      </a>
      <a class="drawer-row" style="--i: 9" href="https://atom-planetarium.pages.dev/seawater-uranium">
        <pre class="project-art sub-art" data-art="seawater" aria-hidden="true">{{ art.seawater }}</pre>
        <strong class="drawer-title">Uranium from Seawater</strong>
      </a>
    </div>
    <script>
      (() => {
        const drawer = document.getElementById("atom-studies");
        const card = drawer.parentElement;
        const buttons = card.querySelectorAll("[aria-controls]");
        function toggle() {
          const open = drawer.hidden;
          drawer.hidden = !open;
          card.classList.toggle("is-open", open);
          buttons.forEach(button => button.setAttribute("aria-expanded", String(open)));
        }
        buttons.forEach(button => { button.onclick = toggle; });
        toggle();
      })();
    </script>
  </section>

  <section class="project-card">
    <h3><a href="https://github.com/noahsong-sdg/physics-evals">Physics-Evals</a></h3>
  </section>

  <section class="project-card">
    <h3><a href="/writing/is-beam-driven-fusion-dead-in-the-water/">Beam-Driven Fusion</a> <span class="project-year">(<a href="https://github.com/noahsong-sdg/beam-driven-fusion">code</a>)</span></h3>
  </section>

  <section class="project-card">
    <h3>Driven PMI</h3>
  </section>

  <section class="project-card has-art">
    <pre class="project-art" data-art="plasma" aria-hidden="true">{{ art.plasma }}</pre>
    <div class="project-body">
      <h3><a href="/writing/experiments-with-multifluid-models/">isotope separation</a> <span class="project-year">(<a href="https://github.com/noahsong-sdg/plasma-centrifuge">code</a>)</span></h3>
      <p>playing with multifluid models of spinning plasmas.</p>
    </div>
  </section>

  <section class="project-card has-art">
    <pre class="project-art" data-art="transmutation" aria-hidden="true">{{ art.transmutation }}</pre>
    <div class="project-body">
      <h3><a href="https://github.com/noahsong-sdg/tokamak-transmutation">fusion neutronics &amp; transmutation</a></h3>
      <p>3d openmc + paramak + dagmc tokamak blanket models for gold, nuclear batteries, and medical isotopes, with 3d ports, spin-polarized sources, coupled depletion, and criticality scans.</p>
    </div>
  </section>
</div>

### in my past

<div class="project-stack">
  <section class="project-card has-art">
    <pre class="project-art" data-art="smes" aria-hidden="true">{{ art.smes }}</pre>
    <div class="project-body">
      <h3><a href="https://github.com/noahsong-sdg/smes-design">SMES for AI power smoothing</a></h3>
      <p>(paused)</p>
    </div>
  </section>

  <section class="project-card has-art">
    <pre class="project-art" data-art="mhd" aria-hidden="true">{{ art.mhd }}</pre>
    <div class="project-body">
      <h3><a href="https://github.com/noahsong-sdg/sc-mhd">superconducting mhd</a> <span class="project-year">(December 2026)</span></h3>
      <p>built sims for superconducting MHD generators after seeing it in Wilson&rsquo;s <em>Superconducting Magnets</em>. unfortunately even with a free magnet it loses on the grid.</p>
    </div>
  </section>

  <section class="project-card has-art">
    <pre class="project-art" data-art="niobium" aria-hidden="true">{{ art.niobium }}</pre>
    <div class="project-body">
      <h3><a href="https://github.com/noahsong-sdg/sc-dft-exp">Superconducting Stability &amp; DFT Benchmarks</a> <span class="project-year"></span></h3>
      <p>Microscopic magnetic-stability studies for low-&kappa; niobium superconductors on commodity hardware, plus archived IsoME/SCTK benchmarks.</p>
    </div>
  </section>

  <section class="project-card has-art">
    <pre class="project-art" data-art="vortices" aria-hidden="true">{{ art.vortices }}</pre>
    <div class="project-body">
      <h3><a href="https://github.com/noahsong-sdg/flux-pinning">vortices in sc magnets</a> <span class="project-year">(October 2026)</span></h3>
      <p>simulated sc thin films using time dependent ginzburg landau. mostly slop</p>
    </div>
  </section>

  <section class="project-card has-art">
    <pre class="project-art" data-art="solenoid" aria-hidden="true">{{ art.solenoid }}</pre>
    <div class="project-body">
      <h3><a href="https://github.com/noahsong-sdg/field-lab">magnet eng stuff</a> <span class="project-year">(November 2026)</span></h3>
      <p>Superconducting magnet geometry, load-line, and winding-grading experiments built alongside Wilson&rsquo;s <em>Superconducting Magnets</em>.</p>
    </div>
  </section>

  <section class="project-card">
    <h3><a href="https://github.com/noahsong-sdg/rebco-factory-model">REBCO manufacturing economics</a></h3>
    <p>modeled how defects, repairs and qualification delays affect the economics of making superconducting tape. in one simulation, clustering defects instead of scattering them raised usable yield from 72% to 92% for orders requiring at least 500 m per piece. but its SLOP and UNREFINED b/c i got bored</p>
  </section>

  <section class="project-card">
    <h3><a href="https://github.com/noahsong-sdg/realnvp_jax">RealNVP in JAX</a> <span class="project-year">(November 2025)</span></h3>
  </section>

  <section class="project-card">
    <h3><a href="/files/tqfts_noahsong.pdf">Topological Quantum Field Theory</a> <span class="project-year">(Fall 2025)</span></h3>
    <p>A short introduction to infinity categories and topological quantum field theories.</p>
  </section>

  <section class="project-card">
    <h3><a href="https://github.com/noahsong-sdg/gfn1_optim">GFN1 Optimization</a> <span class="project-year">(June 2025)</span></h3>
  </section>

  <section class="project-card">
    <h3><a href="https://github.com/noahsong-sdg/trem2_unidock">TREM2 Drug Discovery</a> <span class="project-year">(June 2025)</span></h3>
  </section>

  <section class="project-card">
    <h3><a href="https://github.com/noahsong-sdg/hubbard">Hubbard Model</a> <span class="project-year">(April 2025)</span></h3>
    <p>A study of the Hubbard model, magnetic phase transitions, and later SSH and Floquet-drive experiments.</p>
  </section>

  <section class="project-card">
    <h3><a href="https://github.com/noahsong-sdg/chem5555_md">Molecular Dynamics in Julia</a> <span class="project-year">(April 2025)</span></h3>
  </section>

  <section class="project-card">
    <h3><a href="https://github.com/noahsong-sdg/qchem_cpp">Quantum Chemistry in C++</a> <span class="project-year">(January 2025)</span></h3>
  </section>

  <section class="project-card">
    <h3><a href="/school/">School</a> <span class="project-year">(Fall 2023–Spring 2026)</span></h3>
  </section>
</div>

<script src="{{ '/js/project-art.js' | url }}" defer></script>
