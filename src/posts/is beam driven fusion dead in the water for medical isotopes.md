---
publishedDate: "2026-12-20"
title: "is beam-driven fusion dead in the water for medical isotopes?"
permalink: "/writing/is-beam-driven-fusion-dead-in-the-water/"
draft: false
---

<!-- PUBLIC ESSAY START -->

## I. intro

To produce rare and valuable isotopes, [Marathon Fusion](https://www.marathonfusion.com/) plans to use beam-driven fusion, a method typically inferior to using proton cyclotrons. Why is this not a losing move?

The long and short of it is that while compact beam-driven fusion really does lose to proton cyclotrons on radium-226 production (by 32x to 79x!), Marathon is making a play to use beam-driven isotope systems as a commercial stepping stone to full-scale gigawatt fusion power plants, where large breeding blankets can transmute industrial amounts of high-value isotopes. The goal of this piece is to flesh that intermediate piece out, but to get there, lets set the scene.

Marathon wants to produce scarce medical isotopes like actinium-225 (Ac-225), a cancer-killing alpha emitter with global supply around 1.7 Ci/yr.[^tat] For context, 1 Ci of Ac-225 is equivalent to a couple thousand clinical doses.

Our antagonist for this piece, the incumbent for making Ac-225, is off-the-shelf 18 to 20 MeV medical proton cyclotrons like the [IBA Cyclone KIUBE](https://www.iba-radiopharmasolutions.com/en/cyclotrons/cyclone-kiube) and GE PETtrace systems used by commercial suppliers like Ionetix. These machines make Ac-225 by shooting protons into radium-226.

![Technician inspecting an open IBA medical proton cyclotron inside a cleanroom](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/iba_cyclone_cyclotron.png)

*An IBA medical proton cyclotron.*

To make sense of the bull case for Marathon, I began by modeling compact beam-target deuterium-tritium (D-T) fusion against proton cyclotrons (repo link [here](https://github.com/noahsong-sdg/beam-driven-fusion)). As expected, the cyclotron came out cheaper and beat compact D-T by 32x to 79x in radium-226 utilization. (Radium-226 is the feedstock for Ac-225; radium-226 is one of the scarcest, most regulated radioactive materials we have. The total amount is measured in a few hundred grams.)

If your goal is to make a fusion power plant, it's not immediately clear that the first step is to build a compact beam-driven isotope machine! What connects the dots? Well, compact D-T isotope machines allow Marathon to begin iterating on the same 14.1-MeV neutron physics, tritium handling, NRC nuclear licensing, and radiochemical extraction pipeline at roughly 1% the cost while generating revenue. But there's another piece missing for scaling to GW, and it's Marathon's [partial-ionization plasma centrifuge](https://atom-planetarium.pages.dev/marathon): while it has use today by recycling tritium, that same centrifuge can be put at the exhaust of a fusion reactor for tritium exhaust recycling and lithium-6 enrichment for beeg fusion blankets making [gold](https://arxiv.org/abs/2507.13461) and [nuclear-battery isotopes](https://arxiv.org/abs/2605.20260).

![Cutaway schematic of a partially ionized plasma centrifuge showing axial magnetic field lines and radial ion separation](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/centrifuge_diagram.png)

*A schematic of a partially ionized plasma centrifuge for isotope separation and tritium recycling (interactive model on [Atom Planetarium](https://atom-planetarium.pages.dev/marathon)).*

Section II explains why compact beam-driven D-T struggles against cyclotrons. Section III looks at the higher-power plasma machines that can beat cyclotrons and why Marathon isn't building them yet, and Section IV wraps us up.

(coding agents used for the C++ kernels, Monte Carlo runs, and plots! all errors mine.)

---

## II. compact d-t is hard

Thermal issues are the biggest hurdle with compact D-T. These are particularly brutal because when the target overheats, the tritiated film blisters, dumps its very expensive tritium gas, or cracks, putting a hard cap on clinical neutron volume. In our sims (see the repo), the drum material, lithium tritide (LiT), has poor heat conduction across the target and hot lithium vapor leaks into the vacuum chamber, capping it at 44.5 kW of power.[^solid] A metallic scandium-tritide film on copper (ScT2/Cu) has far better heat handling, getting us to 172.4 kW ($8.31 \times 10^{13}\ \mathrm{n/s}$).

![Engineering cutaway of a compact rotating solid D-T target drum hit by a deuterium ion beam and surrounded by radium-226 target capsules](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/render_solid_dt_drum.jpg)

*A deuterium ion beam smites a small spot on a spinning cooled drum coated in tritiated metal, spraying 14.1 MeV neutrons outward in every direction toward a ring of radium-226 target capsules.*

![3D render of a full compact beam-driven D-T neutron generator beamline from Atom Planetarium](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/atom_beam_target.png)

*Our full 3D beam-driven D-T accelerator and target beamline render on [Atom Planetarium](https://atom-planetarium.pages.dev/marathon?machine=source).*

One alt is to fade solid drums and shoot the beam through a supersonic jet of tritium gas. In our fluid sims, that pushes the upper bound to $1.61 \times 10^{14}\ \mathrm{n/s}$ (roughly double the best solid drum, but still thousands of times too weak to breed medical isotopes without radium-226), but has the disadvantage of a requisite 10 to 29 kilograms of radioactive tritium gas circulated continuously through massive vacuum pumps. That's enough tritium to fuel a gigawatt fusion plant, and tritium is not cheap: commercial heavy-water reactor tritium sells for roughly \$30,000 per gram, or \$30 million per kilogram, putting 10 to 29 kg at \$300M to \$870M in tritium fuel alone.[^tritium]

![3D render of a supersonic tritium gas-jet target system from Atom Planetarium](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/atom_gas_target.webp)

*Our 3D render of a supersonic tritium gas-jet target and differential pumping stages on [Atom Planetarium](https://atom-planetarium.pages.dev/beam-fusion).*

This is not the end of heartaches for compact D-T. A \$20M cyclotron yotes its beam into a tiny 0.1 to 1 g radium foil, making our magic substance at \$808/mCi and requiring just 11.8 g of radium-226 for 100 Ci/yr.[^cyclotron] On the other hand, in our model, 14-MeV fusion neutrons go everywhere, so catching them requires wrapping the drum in a 100-gram radium halo (leaking 17.9 Ci/day of radon-222, very sketchy). At full power, our models need 373 to 928 g of radium-226 for 100 Ci/yr (31.7x to 78.9x worse than a cyclotron) and cost more per millicurie in our \$26M to \$65M facility guesses (\$901 to \$1,125/mCi for ScT2/Cu, and \$1,040 to \$1,950/mCi for LiT).

### a quick detour: irradiation and bugs in openmc

*Note: this part can be skipped. It is methodologically interesting, though.*

This means that running a 172 kW solid drum requires swapping drums roughly 770 times a year. After 100 hours of 14.1 MeV neutron bombardment and 30 days of cooling, how much radiation would an unfortunate technician absorb standing 30 cm away to swap the target by hand? I simulated the thin niobium-alloy plate sitting behind the tritium film in OpenMC 0.16, the open-source neutronics code used in the fusion industry. Stock OpenMC returned 0.016 mSv/h, putting the technician in healthy territory!

To sanity check, I (neon) verified the result against existing libraries (TENDL-2023 and IRDFF-II) and data from Japan's JAEA FNS fusion facility ([openmc-14mev-chain-audit](https://github.com/noahsong-sdg/openmc-14mev-chain-audit)). The experimentally validated dose rate is 11.97 mSv/h, 744 times hotter than we got above!

![Paired OpenMC 30 cm shutdown dose curves for Nb-1Zr and Mo-TZM target backings showing stock OpenMC underpredicting 30-day Nb dose by 744x](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/fig3a_nb1zr_744x_r2s.png)

*Contact dose rate 30 cm from an irradiated target backing after 100 hours of fusion neutrons. Stock OpenMC (dashed red) incorrectly drops below the 0.1 mSv/h safety limit at 30 days.*

Why did OpenMC miss a 744x radiation hazard? To track how materials turn radioactive, OpenMC uses XML lookup files ("fast chains") telling us which child isotopes get instantiated after fast neutrons hit an atom.[^fispact] All fast chains distributed by OpenMC (ENDF/B-VIII.0, VIII.1, JEFF-4.0, and JENDL-5.0) were designed for fission and slow neutron capture and splitting uranium. We found four bugs in OpenMC while doing these validations:

1. Excited atoms ("isomers") get erased: when a 14-MeV neutron knocks a particle out of a nucleus, the atom can end up in a number of states:

```xml
<nuclide name="Nb93" reactions="6">
  <reaction type="(n,2n)" Q="-8833000.0" target="Nb92"/>
  <reaction type="(n,3n)" Q="-16715000.0" target="Nb91"/>
  <reaction type="(n,p)" Q="693000.0" target="Zr93"/>
  <reaction type="(n,a)" Q="4918000.0" target="Y90"/>
  <reaction type="(n,gamma)" Q="7214000.0" target="Nb94" branching_ratio="0.3100506"/>
  <reaction type="(n,gamma)" Q="7214000.0" target="Nb94_m1" branching_ratio="0.6899494"/>
</nuclide>
```

Note that slow neutron capture bifurcates into Nb94 and Nb94_m1, while (n,2n) goes 100% straight to ground-state Nb92 and erases excited Nb92_m1 completely! That erases niobium-92m on target backings (744x), silver-108m in superconducting magnets (up to 4.1x), mercury-197m in gold blankets, and plutonium-236 (302x) and uranium-232 (432x) in nuclear safeguards. There's apparently a fancy new library (ENDF/B-VIII.1), but it also doesn't have what we need (and OpenMC's Python builder still hardcodes 1.0 to the ground state):

```python
# openmc/deplete/chain.py: Chain.from_endf()
reactions = ('(n,2n)', '(n,3n)', '(n,4n)', '(n,gamma)', '(n,p)', '(n,a)')
...
daughter = f'{openmc.data.ATOMIC_SYMBOL[Z]}{A}'
nuclide.add_reaction(name, daughter, q_value, 1.0)  # 100% ground state
```

![Bar chart showing stock OpenMC underprediction factors across target backings, nuclear safeguards, tokamak walls, magnets, and natural-lithium tritium breeding](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/fig3b_error_spectrum.png)

*How much stock OpenMC underpredicts radiation doses and safeguards isotopes across target backings, neptunium safeguards, first walls, and superconducting magnets.*

2. As the Python code snippet above shows, OpenMC's default skips multi-particle breakup reactions like (n,t), (n,nt), (n,d), (n,np), and (n,na) that only apparate at high fusion energies, leaving zero tritium-breeding reactions on lithium and beryllium.
3. OpenMC reads an empty reaction slot instead of the slot where the libraries store tritium production, losing 46.4% of tritium breeding in natural lithium.

![Stacked bar chart showing silent lithium-7 tritium breeding loss across lithium-6 enrichments fixed by reading MT=205](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/fig4a_li7_mt205_enrichment.png)

*Tritium breeding across lithium-6 enrichment levels. Reading OpenMC's default empty lithium-7 slot drops 46.4% of tritium in natural lithium (35.2% at 30% enrichment); switching to reaction code 205 recovers 99.7%.*

4. OpenMC discretely strips decay-only excited atoms when exporting materials for photon transport, and its own chain validation tool crashed on stable atoms (fixed on [OpenMC PR #4301](https://github.com/openmc-dev/openmc/pull/4301)).

The naive approach of borrowing the excited-state percentage from Europe's TENDL library and pasting it into OpenMC's US ENDF transport model ends up being wrong: the two libraries disagree on the total reaction probability (on niobium, ENDF is 19% larger than TENDL, so multiplying TENDL's percentage by ENDF's bigger total invents a fake +19% error). Instead, we divide TENDL's excited-state cross-section by ENDF's total cross-section:

$$b_{m_k}^{\mathrm{rate}} = s_{\mathrm{cap}}\,\frac{\langle\sigma_{m_k}^{\mathrm{TENDL}}\rangle_\phi}{\langle\sigma_{\mathrm{tot}}^{\mathrm{ENDF}}\rangle_\phi}$$

When OpenMC multiplies that ratio back by ENDF's total cross-section during a run, ENDF's total cancels out, preserving the isomer production rate (within 0.09% of the international niobium dosimetry standard). Let's apply the same sanity check! Stock OpenMC predicted 0% of the measured niobium decay heat, 41% on molybdenum, and 170% to 185% on silver, whereas our chad fix gets 82% on niobium and molybdenum and 115% on silver. Hooray![^fns]

![Experimental validation comparing stock OpenMC, patched OpenMC, and FISPACT-II against JAEA FNS fusion foil calorimeter decay-heat measurements](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/fig4c_jaea_fns_ce.png)

*Predicted vs. measured decay heat (C/E, where 1.0 is exact) on JAEA FNS metal foils.*

AFAIK OpenMC is a standard tool used for modeling fusion blankets, so I sorta replicated four published 2024 to 2026 OpenMC design papers in 3D toroidal geometry to see if these findings actually do anything:[^litpapers]

![3D compact-tokamak shutdown dose error ratios across eight structural alloys and superconducting REBCO magnets](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/fig4b_3d_tokamak_rebco_r2s.png)

*3D tokamak shutdown-dose underprediction ratios across structural alloys and superconducting REBCO magnets (capped at physical neutron quench fluence).*

- Marathon Fusion [Scalable Chrysopoeia (arXiv:2507.13461)](https://arxiv.org/abs/2507.13461): their gold yield (0.996x) and 17.7-year gold-195 cooldown (1.003x) are the same. OpenMC excludes 5.14 kg of excited mercury-197m, which raises 1-hour mercury decay heat by 1.80x and radiation outside a 10 mm mercury pipe by 2.51x.
- Marathon Fusion [Nuclear Batteries (arXiv:2605.20260)](https://arxiv.org/abs/2605.20260): their neodymium-to-promethium battery blanket holds (0.9995x). On two secondary materials they tested for nuclear batteries, stock OpenMC kills a radioactive cadmium isotope (Cd-113m) and overestimates krypton-85 production by 28.2%.
- Maritime Fusion [Yinsen (arXiv:2605.04190)](https://arxiv.org/abs/2605.04190) and MIT PSFC [MANTA (arXiv:2405.20243)](https://arxiv.org/abs/2405.20243): Yinsen avers it can recycle its metal blanket tank hands-on after shutdown, BUT stock OpenMC underestimates long-lived radiation by 1.62x at 200 years and 1.38x at 1,000 years, so you wouldn't want to take a job anywhere near those reactors as it is now! MANTA's vanadium vessel is fine (1.02x).

But that's enough of that boring safety stuff. Let's make some magic happen!

---

## III. lets do some alchemy (frugally!)

We plot every 14-MeV D-T machine on a neutron-rate phase diagram.

![Universal 14-MeV D-T target frontier from 10^12 to 10^20 n/s spanning solid drums, gas jets, 20 T magnetic mirrors, and gigawatt tokamaks](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/fig5a_dt_phase_diagram.png)

*Universal 14-MeV D-T neutron-rate frontier: compact solid targets cap below $10^{14}\ \mathrm{n/s}$ where cyclotrons dominate, while permanent thorium-229 breeding without external radium-226 opens only past $10^{17}\ \mathrm{n/s}$.*

OK so I haven't explained what a volumetric plasma source is. How is it so goated with the sauce? When you shoot a deuterium beam into a cold solid drum, 99.99% of the beam's energy becomes useless heat. In a volumetric plasma source, you trap hot ionized tritium gas inside a magnetic bottle (hence the name, volumetric plasma!). Because the plasma's electrons are already hot (duh), deuterium decelerates thousands of times more slowly and fuses across a large 3D volume instead of melting a tiny solid surface.

I modeled two possible implementations:

1. A 20 T superconducting beam-driven magnetic mirror ($Q \approx 0.04$, $7.12 \times 10^{17}\ \mathrm{n/s}$): two chungus 20 T hi-T superconducting magnets pinch both ends of a magnetic cylinder, juggling a tritium plasma back and forth like a slinky while angled neutral deuterium beams nail that sucker.[^wham]

![Engineering cutaway of a 20-tesla high-temperature superconducting beam-driven magnetic mirror with oblique neutral beam injectors and a cylindrical breeding blanket](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/render_20t_hts_mirror.jpg)

2. A gigawatt D-T tokamak blanket ($>10^{20}\ \mathrm{n/s}$): a torus fusion power plant surrounded by modular breeding and transmutation blankets.

![Engineering cutaway of a gigawatt-class D-T tokamak fusion reactor with modular transmutation breeding blankets and D-shaped superconducting magnets](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/render_gw_tokamak_blanket.jpg)

Double clicking into the mag mirror with OpenMC, the surrounding molten-salt blanket bred enough tritium to fuel itself (TBR = 1.118; yay! we don't have to buy more tritium!) and turned thorium-230 (recovered from recycle-maxxing old uranium-mining waste) into 1.94 Ci/yr of permanent 7,932-year thorium-229. An annual batch of thorium-229 is our golden goose, continuously yielding 35.7 Ci/yr of pure Ac-225 for centuries with zero exogeneous radium-226!

![Horizontal bar chart comparing standardized Ac-225 production cost and radium feedstock requirements across all five clinical pathways](/files/posts/openmc-fusion-chains-and-dt-phase-diagram/fig5b_ac225_pathway_benchmark.png)

*Standardized Ac-225 production cost and radium-226 feedstock comparison across all five clinical pathways.*

So when do we lock in on this john? Why isn't Marathon just building that? A gigawatt D-T tokamak costs billions of dollars and prolly still needs net-energy ($Q > 1$) and first-wall longevity, which a \$25M Series A cannot stretch into. Instead, Marathon has a panoply of practical paths to victory: targeting alternate medical isotopes (like terbium-149) where proton cyclotrons don't compete, selling their plasma centrifuge and fuel-cycle hardware to other fusion co's, or deploying their transmutation blankets onto early gigawatt tokamaks built by partner power-plant companies.

In addition, the smaller 20 T beam-driven mirror runs into a number of engineering problems. Ask AI about them!

---

## IV. conclusion

Proton cyclotrons brutally frame mog compact D-T in the status quo in terms of Ra-226 utilization and cost. But that's A-OK! It feeds into Marathon's master plan to harness the power of the stars. Their neutron gun and plasma centrifuge act as natural commercial vehicles because they share the same 14-MeV tritium handling, nuclear licensing, and isotope-separation hardware and save mucho moolah, simultaneously accruing street cred on the arduous journey to gigawatt tokamak blankets. I am stoked to see their progress in coming years!

Caveats:

1. Mirror costs (\$419 to \$3,286/mCi) exclude industrial Thorex reprocessing, fission-waste vitrification, and medical-grade milking. I haven't done this analysis yet, but I hope to!
2. Newly injected multi-particle breakup channels remain ground-state-routed and XML chains stay single-spectrum until OpenMC natively tallies energy-dependent isomer cross-sections. I'm also not sure how much this matters; it's something I have to look into.
3. Our four literature rebuilds use concentric elliptical tori rather than the authors' unreleased CAD meshes; while our Marathon Chrysopoeia surrogate reproduces their published inventory and yield numbers closely, I frankly have no idea on the level of fidelity my models have to the Marathon models.
4. Mirror plasma closure uses a 0D power balance rather than a full 2D Fokker-Planck and Alfvén Ion Cyclotron stability code, which can shift mirror fusion gain and neutron output by roughly ±30% to 50% (shifting exact per-mCi costs proportionally, while leaving the four-order-of-magnitude gap above solid drums and the 10,715x dilution and fast-fission realities unchanged). On the OpenMC side, JAEA FNS target downscatter leaves both stock and patched OpenMC ~9% below FISPACT-II on niobium, molybdenum, and cobalt, which is an order of magnitude smaller than the 1.6x to 744x stock-chain errors we fixed.

[^tat]: Legacy Th-229 supply (~1.7 Ci/yr) and clinical targeted alpha therapy dose benchmarks from A. Morgenstern et al., *Current Radiopharmaceuticals* 11 (2018) 200-208, and A. K. H. Robertson et al., *Current Radiopharmaceuticals* 11 (2018) 156-172; full modeling compilation in [beam-driven-fusion](https://github.com/noahsong-sdg/beam-driven-fusion).
[^solid]: Solid rotating-target simulations in [beam-driven-fusion](https://github.com/noahsong-sdg/beam-driven-fusion), validated zero-free-parameter against LLNL RTNS-II (J. C. Davis et al., *IEEE Trans. Nucl. Sci.* 26 (1979) 3058-3060; D. W. Heikkinen & C. M. Logan, *Nucl. Instrum. Methods B* 10-11 (1985) 835-838), IPR's 2 kW TiT generator (S. Vala et al., *Fusion Eng. Des.* 217 (2025) 115158), and Li-LiT dissociation data (E. Veleckis, *J. Nucl. Mater.* 79 (1979) 20-27).
[^tritium]: M. Kovari et al., Tritium resources available for fusion reactors, *Nuclear Fusion* 58 (2018) 026010; R. J. Pearson et al., Tritium supply and use: a key issue for the development of nuclear fusion energy, *Fusion Engineering and Design* 136 (2018) 1140-1148 (commercial CANDU tritium baseline ~\$30,000/g).
[^cyclotron]: Proton cyclotron Ra-226(p,2n)Ac-225 yields from C. Apostolidis et al., *Applied Radiation and Isotopes* 62 (2005) 383-387, and O. Lebeda et al., *Nuclear Medicine and Biology* 142-143 (2025) 108995; D-T Ra-226(n,2n) cross-section checks from L. P. O'Connor & J. L. Perkin, *J. Inorg. Nucl. Chem.* 13 (1960) 5-12, and Y. Sasaki et al., *J. Nucl. Sci. Technol.* 61 (2024) 251-260. Dollar-per-mCi figures apply our standardized 20%/yr capital-recovery financing model to an illustrative \$20M cyclotron versus \$26M to \$65M compact D-T facilities rather than private vendor quotes.
[^fispact]: J.-Ch. Sublet et al., *Nuclear Data Sheets* 139 (2017) 77-137; P. K. Romano et al., *Annals of Nuclear Energy* 152 (2021) 107989.
[^fns]: M. R. Gilbert et al., UKAEA Report CCFE-R(18)002 (2018); F. Maekawa et al., *Journal of Nuclear Science and Technology* 38(1) (2001) 53-62; A. J. Koning et al., *Nuclear Data Sheets* 155 (2019) 1-55.
[^litpapers]: G. Rutherford et al. (MANTA), *Plasma Physics and Controlled Fusion* 66(10) (2024) 105006; J. Cohen et al. (Yinsen), arXiv:2605.04190 (2026); A. Rutkowski, J. Harter, J. Parisi (Marathon Fusion), arXiv:2507.13461 (2025); J. F. Parisi (Marathon Fusion), arXiv:2605.20260 (2026).
[^wham]: P. A. Bagryansky et al., *Fusion Engineering and Design* 70 (2004) 13-33 and *Physical Review Letters* 114 (2015) 205001; D. V. Yurov et al., *Plasma Physics Reports* 42 (2016) 210-225; D. Endrizzi et al., *Journal of Plasma Physics* 89(5) (2023) 975890501.

<!-- PUBLIC ESSAY END -->

## Private Notes
- Revised to address all 144 seventh-round Plannotator voice and phrasing annotations (2026-12-23): applied every single wording swap, cut, and Noah-voice expression verbatim while keeping peer-reviewed footnotes intact.
