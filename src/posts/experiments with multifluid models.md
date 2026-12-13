---
publishedDate: "2026-12-10"
title: "experiments with multifluid plasma centrifuge models"
permalink: "/writing/experiments-with-multifluid-models/"
draft: false
---

<!-- PUBLIC ESSAY START -->

[note: since the stuff here is so banal i left it unpolished. publishing anyways b/c i want to move on to more exciting projects!]

## I. why spin a plasma?

because tritium is scarce, D–T fusion plants have a fuel-cycle problem: a reactor burns only a small fraction of the fuel you inject on any given pass, so most of the deuterium and tritium leaves through the divertor (exhaust pipe) mixed with helium ash ($^4\text{He}$).

in efficiency-maxxing tritium burn, one cares about how much helium ash you can tolerate and how much faster your exhaust system removes helium than fuel.[^whyte][^parisi] thus, engineers can hill climb what's called "mass selective pumping": separating species by mass right near the exhaust stream instead of sending the entire gas throughput through slow, high-inventory cryogenic separation trains.

One candidate is a partially ionized plasma centrifuge. Cao and Acciarri at Marathon Fusion made a model of one and matched it against hydrogen/deuterium (H/D) experiments to within about 26%[^cao] ([here's](https://atom-planetarium.pages.dev/marathon.html) a 3d render of what it might look like!).

centrifuges are ez to understand:

$$\text{Drive } (\mathbf{J} \times \mathbf{B}) \;\longrightarrow\; \text{Drag (ion–neutral friction)} \;\longrightarrow\; \text{Heat} \;\longrightarrow\; \text{Separate}$$

An axial magnetic field ($B = 0.5\text{ T}$) threads a cylindrical chamber while radial current flows inward from the outer anode wall ($r = 18\text{ cm}$) to a central cathode. The $\mathbf{J} \times \mathbf{B}$ Lorentz force spins the ions azimuthally; collisions drag the neutral gas along into rotation; and centrifugal force pushes heavier isotopes outward more strongly than lighter ones.

For rigid rotation at uniform temperature, the equilibrium separation factor $\alpha$ between two radii $r_1$ and $r_2$ is just a Boltzmann balance between centrifugal potential and thermal kinetic energy:

$$\alpha = \exp\!\left[\frac{\Delta m\,\omega^2 (r_2^2 - r_1^2)}{2 k_B T}\right]$$

(In the real non-uniform device, the paper evaluates the full radial integral, Eq. 48.)

ie, the game is to raise $v^2$ as much as possible while keeping $T$ low

b/c im a noobie, i set up two toy experiments:

- A: i basically recreate their multifluid model at a primitive level, and play with some toggles. for instance, the mass rule for elastic collisions.
- B: they note the possibility of outer layer instabilities, so i made a basic linear model to observe the growth rates of instabilities.

(coding agents used! all errors mine)

---

## II. results

1. In a 10 $\mu$s frozen replay of our 2D multifluid model, total heat converged but had an 11–17% local deuterium temperature error near the cathode; doing some adaptive step sizes reduced that to 0.07%. Switching from the paper's 50/50 friction heat split to a mass-weighted rule moved $T_D$ by 22% near the cathode tip, but moved equilibrium $\alpha$ at the midplane probes ($r = 8, 17\text{ cm}$) by only 0.07%.
2. use a 1D radial surrogate of the outer shear layer: perturbations grow with e-folding time of $\tau \approx 15\ \mu\text{s}$ (~150 e-folds). changing the given parameters from the paper doesnt change this value either!

so why care? well, these results simpliciter are not too interesting... the first is expectedly a nothing burger, while the second needs to be better powered to give us something interesting / applicable. but the investigation was helpful from a pedagogical perspective!

---

## III. A: details

### the 2D multifluid setup

this is an axisymmetric ($r$–$z$) multifluid model tracking density $n_s$, velocity $\mathbf{v}_s$, and temperature $T_s$ for four species $s \in \{e, i, \text{H}, \text{D}\}$. These are just the standard fluid conservation laws for mass, momentum, and thermal energy written once per species (following §III of Cao and Acciarri), coupled together by collisional friction $\mathbf{R}_{st}$ and heating $Q_s$:

$$\partial_t n_s + \nabla\cdot(n_s \mathbf{v}_s) = S_s$$

$$m_s n_s \frac{d\mathbf{v}_s}{dt} = q_s n_s(\mathbf{E} + \mathbf{v}_s \times \mathbf{B}) - \nabla p_s + \sum_t \mathbf{R}_{st} + \nabla\cdot\boldsymbol{\Pi}_s$$

$$\frac{3}{2} n_s \frac{dT_s}{dt} = -p_s \nabla\cdot\mathbf{v}_s - \nabla\cdot\mathbf{q}_s + Q_s$$

The electric field $\mathbf{E}$ comes from enforcing current continuity ($\nabla \cdot \mathbf{J} = 0$, i.e. charge doesn't pile up anywhere in the chamber).

we run the solver on a coarse $72 \times 34$ grid (compared to the paper's $310 \times 621$) using backward Euler, conjugate gradient for $\nabla \cdot \mathbf{J} = 0$, and adaptive timestepping. we do a 10 $\mu$s frozen replay restarted from a saved 832 A state, holding species populations and collision rates fixed and isolating friction drag and neutral heating. all this to say: its very much a toy model

### timestep check

Checking timestep convergence on the 10 $\mu$s replay turned up a minor numerical annoyance: total deposited heat converged to 0.081%, while local deuterium temperature in a low-density axis cell right past the cathode tip (cell 1020) stayed stuck at 11–17% across fixed-step halvings.

![Change between successive runs against timestep: total heat falls to 0.081%, fixed-step D temperature stays near 11–17%, and adaptive steps bring D down to 0.07%](/files/posts/experiments-with-multifluid-models/refinement.png)

*Timestep refinement on the 10 $\mu$s frozen replay (832 A). Total heat converges cleanly, while fixed-step deuterium temperature stays noisy until adaptive step-doubling is turned on.*

why would this happen physically? deuterium is only ~1% of a very thin gas in that cell, so its heat capacity is roughly 1 nJ/eV ($\Delta T_s = \Delta E_s / (\tfrac{3}{2} n_s k_B V_{\text{cell}})$). this vanishes against 2.4 J of total heat while swinging $T_D$ there by 0.5 eV. we can fix this by switching to adaptive step-doubling with an unweighted error norm (dropping $\Delta t$ to ~25 ps initially), which brought both global heat and local $T_D$ down to 0.07% agreement.

### limit test: mass rules

In the paper's friction heating rule (§III.G, Eq. 42), ion–neutral friction heat is split 50/50 between the colliding partners. For elastic collisions between unequal masses (say $\text{H}^+$ colliding with heavier neutral $\text{D}$), the lighter partner recoils harder and carries away more of the heat:

$$Q_a = \frac{1}{2} Q_{ab} \quad \text{vs.} \quad Q_a = \frac{m_b}{m_a + m_b} Q_{ab}, \qquad \frac{m_{\text{H}}}{m_{\text{H}} + m_{\text{D}}} = \frac{1}{3}$$

Running both rules at identical total heat (agreeing to $\sim 10^{-15}\text{ J}$) and identical timesteps gave a big local shift and nothing globally:

![Spatial map of change in D temperature between the mass rule and 50/50 split near the cathode tip](/files/posts/experiments-with-multifluid-models/heatsplit_map.png)

*Change in deuterium temperature between the mass-weighted heat split and the 50/50 rule on the 10 $\mu$s frozen replay, zoomed near the cathode tip and cell 1020.*

Near the cathode tip, $T_D$ shifts by 22%, roughly 300× larger than our 0.07% timestep convergence floor.

Out on the midplane where the diagnostic probes actually measure separation ($r = 8\text{ cm}$ and $17\text{ cm}$), equilibrium $\alpha(8, 17\text{ cm})$ moves by only 0.070%. Why? Because the cathode-tip gas where $T_D$ jumps 22% is roughly 5,000 times thinner than the gas at the probes. Even if that extra energy conducted outward over milliseconds, napkin math caps the temperature effect at the probes below ~0.4%, and H and D equilibrate thermally within about a microsecond anyway.

so who gets the friction heat (the 50/50 partition) barely moves separation, not really interesting here, either, but hey.

---

## IV. B: outer instabilities

the paper says that the outside is susceptible to instabilities; i wanted to probe that!

### building a 1D linear stability check

the goal here is kind of to get the smallest model possible (so it can fit in my inchoate intuitions). so i built a separate 1D radial compressible Navier–Stokes stability solver. practically, computationally this means solving an eigenvalue problem:

1. Construct a calibrated single-fluid radial profile $\Omega(r), T(r)$ at the midplane matching the paper's numbers ($U_{\max} \approx 15.3\text{ km/s}$ at $r = 9\text{ cm}$, core $T \approx 1.3\text{ eV}$, wall $T = 300\text{ K}$, in radial centrifugal balance $\partial_r p_0 = \rho_0 V^2 / r$).
2. Perturb every field as $q(r,\theta,z,t) = \bar{q}(r) + \hat{q}(r)\,e^{i(m\theta + kz) + \gamma t}$, drop $O(\epsilon^2)$ terms, and put that john on a grid by Chebyshev collocation. That reduces the PDE to a generalized matrix eigenvalue problem:
$$\gamma\, B \hat{q} = A(m, k)\, \hat{q}$$
where $\operatorname{Re}(\gamma) > 0$ means exponential growth with e-folding time $\tau = 1 / \operatorname{Re}(\gamma)$. We check both axisymmetric rings ($m = 0$) and one-sided bulges ($m = 1$, which 2D axisymmetric codes can't check).
3. we checked the operator against textbook Taylor–Couette onset (0.01% agreement), an independent nonlinear perturbation check ($1.4 \times 10^{-8}$ agreement), and convergence across three radial grids. claude says that these checks are relevant / important? i have not studied these yet, though

![Perturbation amplitude on a log scale versus time in ms, reaching order-1 size around 0.2 ms compared to the 2.5 ms probe time](/files/posts/experiments-with-multifluid-models/growth.png)

*Exponential growth of a $10^{-6}$ initial ripple under the baseline compressible model ($\tau \approx 15\ \mu\text{s}$) and the bounds of the sensitivity sweep ($\tau = 12\text{–}37\ \mu\text{s}$). The diagnostic probes measure at $2.5\text{ ms}$.*

On the calibrated baseline flow, the fastest mode has an e-folding time of $\tau \approx 15\ \mu\text{s}$ (roughly $0.26\text{–}0.46$ of the outer shear rate $U/\delta$). Starting from a $10^{-6}$ init disturbance, a disturbance reaches $O(1)$ amplitude by ~0.2 ms, long before the probes sample at 2.5 ms (~150 growth times).

because we can, we swept every input by $\pm 30\%$ (and viscosity up to $4\times$):

![Horizontal bar chart of growth times across ±30% parameter variations, all falling between 12 and 37 microseconds against the 2,500 microsecond probe line](/files/posts/experiments-with-multifluid-models/ext-stability-sweep.png)

*Sensitivity sweep (using the simpler annulus model, baseline $17\ \mu\text{s}$ vs. $15\ \mu\text{s}$ full compressible). Even stacking every slow-growth perturbation simultaneously gives $\tau = 37\ \mu\text{s}$, still ~68 e-folding times before 2.5 ms.*

since the model is p basic rn, i added two things to see if that changed anything:

- Adding stationary endplates in a 2D ($r$–$z$) eigenproblem moves growth time by under 1% (at some point need to add real ekman layers doe!).
- linearized ion–neutral drag depends on ion density: at the paper's density $(1\text{–}2) \times 10^{19}\text{ m}^{-3}$, growth stays 14–20 $\mu$s, while at a much higher ion density drag eliminates it.

![Finite-height endplate check showing growth time versus aspect ratio](/files/posts/experiments-with-multifluid-models/endplates.png)

*Geometric confinement from finite axial height barely moves the growth rate at the real vessel aspect ratio, so Ekman-driven meridional circulation is the real 2D open question.*

the linear model / dropping $O(\epsilon^2)$ terms says whether a small perturbation grows. when ripples become non-tiny, the nonlinear terms turn on and control saturation.

---

## V. what next?

1. 2D base state → nonlinear saturation
2. adding in $^4\text{He}$
3. i want to learn DSMC and pic!

[^whyte]: D. G. Whyte, R. Delaporte-Mathurin, S. E. Ferry, and S. Meschini, "Tritium burn efficiency in deuterium–tritium magnetic fusion," Nucl. Fusion 63(12), 126019 (2023).
[^parisi]: J. F. Parisi, S. Meschini, A. Rutkowski, and A. Diallo, "Tritium-lean fusion power plants with asymmetric deuterium-tritium transport and pumping," [arXiv:2410.05238](https://arxiv.org/abs/2410.05238) (2024).
[^cao]: S. Cao and M. D. Acciarri, "A multifluid model of hydrogen isotope separation in a partially ionized plasma centrifuge," [arXiv:2611.37058](https://arxiv.org/abs/2611.37058) (2026).

<!-- PUBLIC ESSAY END -->

## Private notes

- Figures copied from `/Users/noahs/omega/research/marathon/talk/out/` into `src/files/posts/experiments-with-multifluid-models/`.
- Flip `draft: false` once you've reviewed the voice, numbers, and any details you want to trim or expand.
- Potential Part II follow-ups once closed & defended:
  1. Track 04 (`04-dt-he-selective-ionization`): closing the electron energy balance for D–T–⁴He selective ionization.
  2. Track 01 (`01-kinetic-core`): DSMC vs continuum fluid breakdown near the thin core.
