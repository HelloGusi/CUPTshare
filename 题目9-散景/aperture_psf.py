"""Ideal thin-lens PSF: all lengths in metres, h in 1/m^2.

Run: python aperture_psf.py
Dependencies: numpy, matplotlib. Outputs go to ./numerical_output/.
The numerical grid samples continuous irradiance; it is not a CMOS pixel model.
"""
from pathlib import Path
import json

import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LogNorm


F = 50e-3
U0 = 1.0
WAVELENGTH = 550e-9
RADIUS = 2e-3
PUPIL_EXTENT = 5.12e-3


def aperture(x, y, kind="circle"):
    """Real amplitude transmission; replace this function for another aperture."""
    if kind == "circle":
        return (x*x + y*y < RADIUS**2).astype(float)
    if kind == "triangle":
        # Equilateral triangle, centred at its centroid, pointing upward.
        return ((y >= -RADIUS / 2) &
                (y <= RADIUS - np.sqrt(3) * np.abs(x))).astype(float)
    if kind == "square":
        return ((np.abs(x) < RADIUS) & (np.abs(y) < RADIUS)).astype(float)
    raise ValueError(kind)


def wave_psf(kind="circle", u=0.5, n=512, pad=4,
             f=F, u0=U0, wavelength=WAVELENGTH):
    """Return sampled wave PSF with its physical coordinates and parameters.

    The FFT normalization is analytic: no post-hoc sum-to-one rescaling.
    n controls pupil sampling; pad refines the image grid only.
    """
    if n % 2 or n < 16 or not isinstance(pad, int) or pad < 1:
        raise ValueError("Use an even n >= 16 and an integer pad >= 1")
    if f <= 0 or u0 <= f or u <= 0 or wavelength <= 0:
        raise ValueError("Require f > 0, u0 > f, u > 0, wavelength > 0")
    v0 = 1 / (1 / f - 1 / u0)
    delta = 1 / u - 1 / u0  # 1 / np.inf is zero
    s = v0 * delta
    dr = PUPIL_EXTENT / n
    rho = (np.arange(n) - n // 2) * dr
    x, y = np.meshgrid(rho, rho)
    a = aperture(x, y, kind)
    area = np.sum(a*a) * dr**2
    if area == 0 or np.any(a[[0, -1], :]) or np.any(a[:, [0, -1]]):
        raise ValueError("Pupil must be nonempty and fit inside the pupil grid")
    p = a * np.exp(1j * np.pi * delta * (x*x + y*y) / wavelength)
    nfft = n * pad
    margin = (nfft - n) // 2
    p = np.pad(p, ((margin, margin), (margin, margin)))
    integral = dr**2 * np.fft.fftshift(np.fft.fft2(np.fft.ifftshift(p)))
    q = wavelength * v0 * np.fft.fftshift(np.fft.fftfreq(nfft, d=dr))
    dq = wavelength * v0 / (nfft * dr)
    h = np.abs(integral)**2 / ((wavelength * v0)**2 * area)
    # Largest phase increment bound in either Cartesian direction on the support.
    amax = max(np.max(np.abs(x[a > 0])), np.max(np.abs(y[a > 0])))
    phase_step = np.pi * abs(delta) / wavelength * (2 * amax * dr + dr**2)
    return dict(q=q, h=h, dq=dq, rho=rho, a=a, area=area,
                s=s, delta=delta, v0=v0, dr=dr, phase_step=phase_step)


def geometric_psf(result, kind):
    """Sample the geometric density. At focus it is a distribution, not an array."""
    if result["s"] == 0:
        return None
    x, y = np.meshgrid(result["q"], result["q"])
    return aperture(x / result["s"], y / result["s"], kind)**2 / (
        result["s"]**2 * result["area"])


def crop(result, half_width=200e-6):
    keep = np.flatnonzero(np.abs(result["q"]) <= half_width)
    return result["h"][np.ix_(keep, keep)]


def main():
    out = Path(__file__).resolve().parent / "numerical_output"
    out.mkdir(exist_ok=True)
    metrics = {}
    fig, axes = plt.subplots(3, 4, figsize=(13.2, 10.2), constrained_layout=True)
    cases = [(np.inf, "Background: u = infinity"),
             (1.0, "Focus: u = 1 m"), (0.5, "Foreground: u = 0.5 m")]
    for row, kind in enumerate(["circle", "triangle", "square"]):
        negative = None
        for col, (u, title) in enumerate(cases, start=1):
            r = wave_psf(kind, u)
            q_um = r["q"] * 1e6
            h = r["h"]
            metrics[f"{kind}_{col}"] = {
                "u_m": None if np.isinf(u) else u,
                "delta_per_m": r["delta"], "s": r["s"],
                "dq_um": r["dq"] * 1e6,
                "pupil_phase_step_bound_rad": r["phase_step"],
                "discrete_psf_integral": float(h.sum() * r["dq"]**2),
                "power_fraction_in_200um_square": float(crop(r).sum() * r["dq"]**2),
            }
            # Display only: divide by each panel's peak, preserving h in the data.
            ax = axes[row, col]
            half = r["dq"] * 1e6 / 2
            im = ax.imshow(h / h.max(), origin="lower",
                           extent=[q_um[0]-half, q_um[-1]+half,
                                   q_um[0]-half, q_um[-1]+half],
                           norm=LogNorm(vmin=1e-4, vmax=1), cmap="magma")
            geo = geometric_psf(r, kind)
            if geo is not None:
                ax.contour(q_um, q_um, geo, levels=[geo.max()/2],
                           colors="cyan", linewidths=0.8)
            ax.set(xlim=(-160, 160), ylim=(-160, 160),
                   title=f"{title}\nDelta = {r['delta']:+.0f} /m",
                   xlabel="x (um)", ylabel="y (um)")
            if col == 1:
                negative = h.copy()
                pupil_ax = axes[row, 0]
                rr = r["rho"] * 1e3
                pupil_ax.pcolormesh(rr, rr, r["a"], cmap="gray", shading="nearest",
                                    vmin=0, vmax=1)
                pupil_ax.set(aspect="equal", title=f"{kind.capitalize()} aperture",
                             xlabel="xi (mm)", ylabel="eta (mm)")
            if col == 3:
                # On an even FFT grid, q -> -q is a modular index reflection.
                reverse = (-np.arange(h.shape[0])) % h.shape[0]
                reflected = h[np.ix_(reverse, reverse)]
                metrics[f"{kind}_symmetry_relative_max_error"] = float(
                    np.max(np.abs(negative - reflected)) / h.max())
                fine_crop = crop(r)
                coarse = wave_psf(kind, u, n=256)
                # Same padded physical extent -> identical dq and crop coordinates.
                coarse_crop = crop(coarse)
                metrics[f"{kind}_refinement_relative_L1_in_200um_square"] = float(
                    np.sum(np.abs(fine_crop - coarse_crop)) / np.sum(fine_crop))
                np.savez_compressed(out / f"{kind}_defocus.npz", q_m=r["q"],
                                    h_per_m2=h, h_geo_per_m2=geo)
    fig.colorbar(im, ax=axes[:, 1:], shrink=0.75, label="Intensity / panel peak (log)")
    fig.suptitle("Ideal thin lens: wave PSF; cyan = geometric boundary\n"
                 "f = 50 mm, focus at 1 m, wavelength = 550 nm; aperture radius = 2 mm")
    fig.savefig(out / "psf_comparison.png", dpi=170)
    plt.close(fig)

    # Independent analytical check: focused square pupil has a sinc^2 profile.
    square = wave_psf("square", u=U0)
    q = square["q"]
    width = 2 * RADIUS
    analytic = width**2 / (WAVELENGTH * square["v0"])**2 * np.sinc(
        width * q / (WAVELENGTH * square["v0"]))**2
    line = square["h"][len(q)//2]
    keep = np.abs(q) <= 100e-6
    metrics["square_focus_sinc_relative_max_error_in_100um"] = float(
        np.max(np.abs(line[keep] - analytic[keep])) / analytic.max())
    # Discrete Parseval is a normalization check, not proof of continuum accuracy.
    metrics["notes"] = [
        "Displayed panels use individual peak normalization only for visualization.",
        "Stored PSFs use physical normalization, without renormalizing cropped data.",
        "FFT Parseval can hold despite aliasing; refinement and analytical checks are separate.",
        "Refinement compares 256 and 512 pupil samples with identical physical extent.",
        "Geometric hard boundaries are point-sampled, so their discrete integral has quadrature error.",
    ]
    (out / "checks.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps(metrics, indent=2))
    print(f"Saved outputs to {out}")


if __name__ == "__main__":
    main()
