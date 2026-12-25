#include <algorithm>
#include <array>
#include <bit>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <functional>
#include <iomanip>
#include <iostream>
#include <numbers>
#include <stdexcept>
#include <string>
#include <string_view>
#include <vector>

namespace {
constexpr double earth_radius_m = 6.371e6;
constexpr double earth_mass_kg = 5.9722e24;
constexpr double gravity_si = 6.67430e-11;
constexpr double specific_energy_si = gravity_si * earth_mass_kg / earth_radius_m;
const double time_seconds = earth_radius_m / std::sqrt(specific_energy_si);
constexpr double density_si = earth_mass_kg / (earth_radius_m * earth_radius_m * earth_radius_m);
constexpr double pressure_si = density_si * specific_energy_si;
constexpr double pi = std::numbers::pi_v<double>;
constexpr double core_fraction = 0.30;
constexpr double crust_fraction = 0.10;
constexpr double hours_before = 0.32;
constexpr double fallback_reference_hours = 3.68;
constexpr double gravity_softening_factor = 0.34;
constexpr double initial_energy = 0.10e6 / specific_energy_si;
constexpr double quantization = 256.0;
constexpr double heat_scale_si = 0.75e6;
constexpr double heat_ceiling_si = 160e6;

struct Scenario {
    double target_mass, impactor_mass, angle, escape_multiplier, hours_after;
    int frames;
    bool layered = false;
};

constexpr Scenario mercury_impact{0.85, 0.25, 34, 3.25, 3.68, 145};
constexpr Scenario merger{0.20, 0.20, 0, 0.88, 8.00, 209};
constexpr Scenario layered_impact{0.85, 0.25, 34, 3.25, 8.00, 0, true};

struct Vec {
    double x = 0, y = 0, z = 0;
    Vec operator+(Vec b) const { return {x + b.x, y + b.y, z + b.z}; }
    Vec operator-(Vec b) const { return {x - b.x, y - b.y, z - b.z}; }
    Vec operator*(double s) const { return {x * s, y * s, z * s}; }
    Vec& operator+=(Vec b) { x += b.x; y += b.y; z += b.z; return *this; }
    Vec& operator-=(Vec b) { x -= b.x; y -= b.y; z -= b.z; return *this; }
    double dot(Vec b) const { return x * b.x + y * b.y + z * b.z; }
    Vec cross(Vec b) const { return {y * b.z - z * b.y, z * b.x - x * b.z, x * b.y - y * b.x}; }
    double norm2() const { return dot(*this); }
    double norm() const { return std::sqrt(norm2()); }
};

struct Eos {
    double density, a, b, A, B, u0, vapor_begin, vapor_end;
};

// Tillotson parameters, Marinova (2011), table 3-1. Pressure and specific energy
// are converted to units with G = Earth mass = Earth radius = 1.
constexpr Eos silicate{2700 / density_si, 0.5, 1.5, 26.7e9 / pressure_si,
    26.7e9 / pressure_si, 487e6 / specific_energy_si, 4.72e6 / specific_energy_si, 18.2e6 / specific_energy_si};
constexpr Eos iron{7860 / density_si, 0.5, 1.5, 128e9 / pressure_si,
    105e9 / pressure_si, 9.5e6 / specific_energy_si, 1.42e6 / specific_energy_si, 8.45e6 / specific_energy_si};
constexpr Eos olivine{3500 / density_si, 0.5, 1.4, 131e9 / pressure_si,
    49e9 / pressure_si, 550e6 / specific_energy_si, 4.5e6 / specific_energy_si, 15e6 / specific_energy_si};

enum class Layer : uint8_t { mantle, core, crust };

Layer body_layer(double enclosed_mass, double mass, bool layered) {
    if (enclosed_mass < core_fraction * mass) return Layer::core;
    return layered && enclosed_mass >= (1 - crust_fraction) * mass ? Layer::crust : Layer::mantle;
}

const Eos& layer_eos(Layer layer, bool layered) {
    if (layer == Layer::core) return iron;
    return layer == Layer::mantle && layered ? olivine : silicate;
}

double pressure(const Eos& m, double rho, double u) {
    const double eta = rho / m.density;
    const double mu = eta - 1;
    const double thermal = m.b * rho * u / (1 + u / (m.u0 * eta * eta));
    const double condensed = m.a * rho * u + thermal + m.A * mu + m.B * mu * mu;
    if (eta >= 1 || u < m.vapor_begin) return std::max(0.0, condensed);
    const double expanded = 1 / eta - 1;
    const double gas = m.a * rho * u +
        (thermal + m.A * mu * std::exp(-5 * expanded)) * std::exp(-5 * expanded * expanded);
    const double blend = std::min(1.0, (u - m.vapor_begin) / (m.vapor_end - m.vapor_begin));
    return std::max(0.0, std::lerp(condensed, gas, blend));
}

struct ColdState { double rho, p, u; };

std::vector<ColdState> cold_curve(const Eos& eos) {
    std::vector<ColdState> curve;
    curve.reserve(2800);
    const double drho = eos.density * 0.0015;
    double u = initial_energy;
    for (double rho = eos.density; rho < 5 * eos.density; rho += drho) {
        const double p = pressure(eos, rho, u);
        curve.push_back({rho, p, u});
        const double mid = rho + 0.5 * drho;
        const double predicted = u + 0.5 * drho * p / (rho * rho);
        u += drho * pressure(eos, mid, predicted) / (mid * mid);
    }
    return curve;
}

const auto iron_curve = cold_curve(iron);
const auto silicate_curve = cold_curve(silicate);
const auto olivine_curve = cold_curve(olivine);

const std::vector<ColdState>& material_curve(const Eos& eos) {
    if (&eos == &iron) return iron_curve;
    return &eos == &olivine ? olivine_curve : silicate_curve;
}

ColdState cold_state_at_pressure(const Eos& eos, double pressure_value) {
    const auto& curve = material_curve(eos);
    const auto upper = std::ranges::lower_bound(curve, pressure_value, {}, &ColdState::p);
    if (upper == curve.begin()) return curve.front();
    if (upper == curve.end()) throw std::runtime_error("Initial pressure exceeds the cold curve");
    const auto& before = *(upper - 1);
    const double mix = (pressure_value - before.p) / (upper->p - before.p);
    return {std::lerp(before.rho, upper->rho, mix), pressure_value, std::lerp(before.u, upper->u, mix)};
}

double cold_energy(const Eos& eos, double rho) {
    const auto& curve = material_curve(eos);
    const auto upper = std::ranges::lower_bound(curve, rho, {}, &ColdState::rho);
    if (upper == curve.begin()) return initial_energy;
    if (upper == curve.end()) return curve.back().u;
    const auto& before = *(upper - 1);
    return std::lerp(before.u, upper->u, (rho - before.rho) / (upper->rho - before.rho));
}

struct Shell { double r, mass, pressure; };
std::vector<Shell> hydrostatic_profile(double mass, double center_pressure, bool layered) {
    constexpr double dr = 0.0015;
    std::vector<Shell> shells{{0, 0, center_pressure}};
    double p = center_pressure;
    double m = 0;
    for (double r = dr; r < 3 && p > 0 && m < 2 * mass; r += dr) {
        const double mid = r - 0.5 * dr;
        const double rho = cold_state_at_pressure(layer_eos(body_layer(m, mass, layered), layered), p).rho;
        const double dm = 4 * pi * mid * mid * rho * dr;
        p -= (m + 0.5 * dm) * rho * dr / (mid * mid);
        m += dm;
        shells.push_back({r, m, p});
    }
    return shells;
}

struct Particle {
    Vec position, velocity, acceleration;
    double mass = 0, u = initial_energy, du = 0;
    double number_density = 0, rho = 0, pressure_volume2 = 0, sound_speed = 0;
    uint8_t material = 0;
};

const Eos& material_eos(uint8_t tag, bool layered) {
    return layer_eos(tag >= 4 ? Layer::crust : (tag & 1) != 0 ? Layer::core : Layer::mantle, layered);
}

std::vector<Particle> create_body(double mass, int origin, double spacing, bool layered) {
    double lo = 0.001, hi = 3.0;
    for (int step = 0; step < 36; ++step) {
        const double mid = 0.5 * (lo + hi);
        if (hydrostatic_profile(mass, mid, layered).back().mass > mass) hi = mid;
        else lo = mid;
    }
    const auto shells = hydrostatic_profile(mass, 0.5 * (lo + hi), layered);
    const double radius = shells.back().r;
    const int limit = static_cast<int>(std::ceil(radius / spacing));
    constexpr std::array<Vec, 4> fcc{{{0, 0, 0}, {0, 0.5, 0.5}, {0.5, 0, 0.5}, {0.5, 0.5, 0}}};
    std::vector<Particle> body;
    std::array<double, 3> masses{};
    for (int ix = -limit; ix <= limit; ++ix) {
        for (int iy = -limit; iy <= limit; ++iy) {
            for (int iz = -limit; iz <= limit; ++iz) {
                for (Vec offset : fcc) {
                    const Vec position = (Vec{double(ix), double(iy), double(iz)} + offset) * spacing;
                    const double r = position.norm();
                    if (r >= radius) continue;
                    const auto shell = std::ranges::lower_bound(shells, r, {}, &Shell::r);
                    const auto layer = body_layer(shell->mass, mass, layered);
                    const uint8_t material = static_cast<uint8_t>(layer == Layer::crust ? 4 + origin : 2 * origin + int(layer));
                    const auto state = cold_state_at_pressure(layer_eos(layer, layered), shell->pressure);
                    const double particle_mass = state.rho * spacing * spacing * spacing / 4;
                    Particle particle;
                    particle.position = position;
                    particle.mass = particle_mass;
                    particle.u = state.u;
                    particle.material = material;
                    body.push_back(particle);
                    masses[int(layer)] += particle_mass;
                }
            }
        }
    }
    if (masses[0] == 0 || masses[1] == 0 || (layered && masses[2] == 0)) {
        throw std::runtime_error("Resolution does not sample every layer");
    }
    const double crust = layered ? crust_fraction : 0;
    const std::array fractions{1 - core_fraction - crust, core_fraction, crust};
    for (auto& p : body) {
        const auto layer = p.material >= 4 ? 2 : p.material & 1;
        p.mass *= mass * fractions[layer] / masses[layer];
    }
    return body;
}

struct Pair { size_t i, j; double r; };

class Sph {
public:
    explicit Sph(double h, bool layered) : h_(h), inverse_h_(1 / h), kernel_(1 / (pi * h * h * h)),
        support2_(4 * h * h), softening2_(std::pow(gravity_softening_factor * h, 2)), layered_(layered) {}

    double forces(std::vector<Particle>& particles, bool dissipate) {
        pairs_.clear();
        for (auto& p : particles) {
            p.acceleration = {};
            p.du = 0;
            p.number_density = kernel_;
        }
        // Direct, pair-symmetric gravity and a compact cubic spline kernel. All
        // particles gravitate even after they leave the hydrodynamic kernel.
        for (size_t i = 0; i < particles.size(); ++i) {
            auto& a = particles[i];
            Vec acceleration{};
            double number_density = 0;
            for (size_t j = i + 1; j < particles.size(); ++j) {
                auto& b = particles[j];
                const Vec r = a.position - b.position;
                const double r2 = r.norm2();
                const double inverse = 1.0 / std::sqrt(r2 + softening2_);
                const Vec gravity = r * (inverse * inverse * inverse);
                acceleration -= gravity * b.mass;
                b.acceleration += gravity * a.mass;
                if (r2 >= support2_) continue;
                const double distance = std::sqrt(r2);
                const double q = distance * inverse_h_;
                const double tail = 2 - q;
                const double w = kernel_ * (q < 1 ? 1 - 1.5 * q * q + 0.75 * q * q * q : 0.25 * tail * tail * tail);
                number_density += w;
                b.number_density += w;
                if (distance > 1e-10) pairs_.push_back({i, j, distance});
            }
            a.acceleration += acceleration;
            a.number_density += number_density;
        }

        double signal = 0;
        for (auto& p : particles) {
            // Number-density form avoids smoothing iron mass into the basalt
            // particle's density at a compositional discontinuity.
            p.rho = p.mass * p.number_density;
            const auto& eos = material_eos(p.material, layered_);
            const double local_pressure = pressure(eos, p.rho, p.u);
            p.pressure_volume2 = local_pressure / (p.number_density * p.number_density);
            const double drho = 0.005 * p.rho;
            constexpr double du = 0.001;
            const double dPdrho = (pressure(eos, p.rho + drho, p.u) - pressure(eos, p.rho - drho, p.u)) / (2 * drho);
            const double dPdu = (pressure(eos, p.rho, p.u + du) - local_pressure) / du;
            p.sound_speed = std::sqrt(std::max(0.0225, dPdrho + dPdu * local_pressure / (p.rho * p.rho)));
            signal = std::max(signal, p.sound_speed);
        }

        for (const auto& pair : pairs_) {
            auto& a = particles[pair.i];
            auto& b = particles[pair.j];
            const Vec r = a.position - b.position;
            const double q = pair.r * inverse_h_;
            const double shape = q < 1 ? -3 * q + 2.25 * q * q : -0.75 * (2 - q) * (2 - q);
            const Vec gradient = r * (kernel_ * inverse_h_ * shape / pair.r);
            const Vec dv = a.velocity - b.velocity;
            const double approach = dv.dot(r);
            double viscous = 0;
            if (dissipate && approach < 0) {
                const double mu = h_ * approach / (pair.r * pair.r + 0.01 * h_ * h_);
                const double c = 0.5 * (a.sound_speed + b.sound_speed);
                viscous = a.mass * b.mass * (-c * mu + 2 * mu * mu) / (0.5 * (a.rho + b.rho));
                signal = std::max(signal, c - 2 * mu);
            }
            const double interaction = a.pressure_volume2 + b.pressure_volume2 + viscous;
            a.acceleration -= gradient * (interaction / a.mass);
            b.acceleration += gradient * (interaction / b.mass);
            const double work = dv.dot(gradient);
            a.du += (a.pressure_volume2 + 0.5 * viscous) * work / a.mass;
            b.du += (b.pressure_volume2 + 0.5 * viscous) * work / b.mass;
        }

        double max_acceleration = 0;
        for (const auto& p : particles) max_acceleration = std::max(max_acceleration, p.acceleration.norm());
        return std::min({0.017, 0.065 * h_ / signal, 0.19 * std::sqrt(h_ / std::max(0.0001, max_acceleration))});
    }

    double step(std::vector<Particle>& particles, double dt, double damping = 0) {
        // A midpoint predictor evaluates both pressure and shock work at
        // the same positions and velocities before the full update.
        initial_.resize(particles.size());
        for (size_t i = 0; i < particles.size(); ++i) {
            auto& p = particles[i];
            initial_[i] = {p.position, p.velocity, p.u};
            p.position += p.velocity * (0.5 * dt);
            p.velocity += p.acceleration * (0.5 * dt);
            p.u = std::max(0.0, p.u + 0.5 * dt * p.du);
        }
        forces(particles, true);
        const double drag = std::exp(-damping * dt);
        for (size_t i = 0; i < particles.size(); ++i) {
            auto& p = particles[i];
            const auto& start = initial_[i];
            p.position = start.position + p.velocity * dt;
            p.velocity = (start.velocity + p.acceleration * dt) * drag;
            p.u = damping > 0 ? cold_energy(material_eos(p.material, layered_), p.rho) : std::max(0.0, start.u + dt * p.du);
            if (!std::isfinite(p.position.norm2() + p.velocity.norm2() + p.u)) {
                throw std::runtime_error("Non-finite SPH state");
            }
        }
        return forces(particles, true);
    }

    double softening2() const { return softening2_; }

private:
    double h_, inverse_h_, kernel_, support2_, softening2_;
    bool layered_;
    std::vector<Pair> pairs_;
    struct StepStart { Vec position, velocity; double u; };
    std::vector<StepStart> initial_;
};

struct BodyState { Vec center, velocity; double mass = 0; };
template <class Indices>
BodyState center_of_mass(const std::vector<Particle>& particles, const Indices& indices) {
    BodyState state;
    for (const size_t index : indices) {
        const auto& p = particles[index];
        state.center += p.position * p.mass;
        state.velocity += p.velocity * p.mass;
        state.mass += p.mass;
    }
    const double inv = state.mass > 0 ? 1 / state.mass : 0;
    state.center = state.center * inv;
    state.velocity = state.velocity * inv;
    return state;
}

std::vector<size_t> all_indices(size_t count) {
    std::vector<size_t> indices(count);
    for (size_t i = 0; i < count; ++i) indices[i] = i;
    return indices;
}

double relax(std::vector<Particle>& body, Sph& sph, double spacing) {
    double limit = sph.forces(body, true);
    for (double elapsed = 0; elapsed < 9.0;) {
        const double dt = std::min(limit, 9.0 - elapsed);
        limit = sph.step(body, dt, 3.0);
        elapsed += dt;
    }
    const auto state = center_of_mass(body, all_indices(body.size()));
    std::vector<double> radii;
    radii.reserve(body.size());
    double residual = 0;
    for (auto& p : body) {
        p.position -= state.center;
        p.velocity -= state.velocity;
        radii.push_back(p.position.norm());
        residual += p.mass * p.velocity.norm2();
    }
    std::ranges::sort(radii);
    std::cerr << body.size() << " particles, relaxed RMS "
        << std::sqrt(residual / state.mass * specific_energy_si) << " m/s\n";
    return radii[radii.size() * 98 / 100] + spacing * 0.28;
}

struct Encounter { Vec position, velocity; double impact_speed; };
Encounter initial_encounter(const Scenario& setup, double contact_distance) {
    const double angle = setup.angle * pi / 180;
    const double mass = setup.target_mass + setup.impactor_mass;
    const double v = setup.escape_multiplier * std::sqrt(2 * mass / contact_distance);
    Vec r{contact_distance, 0, 0};
    Vec velocity{-v * std::cos(angle), -v * std::sin(angle), 0};
    const auto acceleration = [mass](Vec point) {
        const double rr = point.norm();
        return point * (-mass / (rr * rr * rr));
    };
    constexpr int steps = 1600;
    const double dt = -hours_before * 3600 / (steps * time_seconds);
    for (int i = 0; i < steps; ++i) {
        velocity += acceleration(r) * (0.5 * dt);
        r += velocity * dt;
        velocity += acceleration(r) * (0.5 * dt);
    }
    return {r, velocity, v};
}

std::vector<std::vector<size_t>> linked_groups(const std::vector<Particle>& particles,
    const std::vector<size_t>& indices, double link2) {
    std::vector<std::vector<size_t>> groups;
    std::vector<bool> used(indices.size());
    for (size_t seed = 0; seed < indices.size(); ++seed) {
        if (used[seed]) continue;
        used[seed] = true;
        auto& group = groups.emplace_back(1, indices[seed]);
        for (size_t cursor = 0; cursor < group.size(); ++cursor) {
            const Vec position = particles[group[cursor]].position;
            for (size_t j = seed + 1; j < indices.size(); ++j) {
                if (used[j] || (position - particles[indices[j]].position).norm2() >= link2) continue;
                group.push_back(indices[j]);
                used[j] = true;
            }
        }
    }
    return groups;
}

void unbind(std::vector<size_t>& group, const std::vector<Particle>& particles, double softening2) {
    std::vector<size_t> kept;
    while (group.size() >= 5) {
        const Vec velocity = center_of_mass(particles, group).velocity;
        kept.clear();
        for (const size_t i : group) {
            const auto& a = particles[i];
            double binding = 0;
            for (const size_t j : group) {
                if (i == j) continue;
                const auto& b = particles[j];
                binding += b.mass / std::sqrt((a.position - b.position).norm2() + softening2);
            }
            if (0.5 * (a.velocity - velocity).norm2() < binding) kept.push_back(i);
        }
        if (kept.size() == group.size()) break;
        group.swap(kept);
    }
}

using Masses = std::array<std::array<double, 6>, 3>;
Masses find_remnants(const std::vector<Particle>& particles, double spacing, double softening2,
    std::vector<uint8_t>& fate) {
    const double link2 = std::pow(spacing * 1.36, 2);
    std::vector<std::vector<size_t>> remnants;
    for (auto group : linked_groups(particles, all_indices(particles.size()), link2)) {
        if (group.size() < 5) continue;
        unbind(group, particles, softening2);
        for (auto component : linked_groups(particles, group, link2)) {
            unbind(component, particles, softening2);
            if (component.size() >= 5) remnants.push_back(std::move(component));
        }
    }
    std::ranges::sort(remnants, std::greater{}, [&](const auto& group) {
        return center_of_mass(particles, group).mass;
    });
    fate.assign(particles.size(), 2);
    for (size_t group = 0; group < std::min<size_t>(2, remnants.size()); ++group) {
        for (size_t index : remnants[group]) fate[index] = static_cast<uint8_t>(group);
    }
    Masses masses{};
    for (size_t i = 0; i < particles.size(); ++i) masses[fate[i]][particles[i].material] += particles[i].mass;
    return masses;
}

struct Conserved { double energy = 0; Vec momentum, angular; };
Conserved conserved(const std::vector<Particle>& particles, double softening2) {
    Conserved values;
    for (size_t i = 0; i < particles.size(); ++i) {
        const auto& a = particles[i];
        values.energy += a.mass * (a.u + 0.5 * a.velocity.norm2());
        values.momentum += a.velocity * a.mass;
        values.angular += a.position.cross(a.velocity) * a.mass;
        for (size_t j = i + 1; j < particles.size(); ++j) {
            const auto& b = particles[j];
            values.energy -= a.mass * b.mass / std::sqrt((a.position - b.position).norm2() + softening2);
        }
    }
    return values;
}

void append_frame(std::vector<int32_t>& coordinates, const std::vector<Particle>& particles,
    double scale, int coordinate_bytes) {
    const int limit = (1 << (8 * coordinate_bytes - 1)) - 1;
    for (const auto& p : particles) {
        for (double coordinate : {p.position.x, p.position.y, p.position.z}) {
            if (std::abs(coordinate * scale) >= limit) throw std::runtime_error("Position exceeds binary range");
            coordinates.push_back(static_cast<int32_t>(std::lround(coordinate * scale)));
        }
    }
}

void append_heat(std::vector<uint8_t>& heat, const std::vector<Particle>& particles, bool layered) {
    for (const auto& p : particles) {
        const double excess = std::max(0.0, p.u - cold_energy(material_eos(p.material, layered), p.rho));
        const double normalized = std::log1p(excess * specific_energy_si / heat_scale_si) /
            std::log1p(heat_ceiling_si / heat_scale_si);
        heat.push_back(static_cast<uint8_t>(std::lround(255 * std::min(1.0, normalized))));
    }
}

void write_checkpoint(const std::string& path, const std::vector<Particle>& particles,
    const std::vector<uint8_t>& fate, double hours_after) {
    std::ofstream out(path);
    out << "atlas-mercury-impact-1 " << particles.size() << ' ' << std::setprecision(17)
        << hours_after << '\n';
    for (size_t i = 0; i < particles.size(); ++i) {
        const auto& p = particles[i];
        out << p.position.x << ' ' << p.position.y << ' ' << p.position.z << ' '
            << p.velocity.x << ' ' << p.velocity.y << ' ' << p.velocity.z << ' '
            << p.mass << ' ' << int(p.material) << ' ' << int(fate[i]) << '\n';
    }
    if (!out) throw std::runtime_error("Could not write SPH checkpoint");
}

std::vector<double> snapshot_schedule(const Scenario& setup, int cadence_multiplier) {
    std::vector<double> times{-hours_before};
    const auto through = [&](double end, int intervals) {
        const double start = times.back();
        for (int i = 1; i <= intervals; ++i) times.push_back(std::lerp(start, end, double(i) / intervals));
    };
    if (setup.layered) {
        through(0.48, 160 * cadence_multiplier);
        through(fallback_reference_hours, 100 * cadence_multiplier);
        through(setup.hours_after, 72 * cadence_multiplier);
    } else {
        through(setup.hours_after, setup.frames - 1);
    }
    return times;
}

void write_output(const std::string& base, const std::vector<Particle>& particles,
    const std::vector<uint8_t>& fate, const std::vector<int32_t>& coordinates,
    const std::vector<uint8_t>& heat, const Masses& masses,
    const Conserved& start, const Conserved& end, const Encounter& orbit,
    const Scenario& setup, const std::vector<double>& times, const std::vector<uint8_t>& earlier_fate,
    double scale, double spacing, double largest_error, int steps, int coordinate_bytes) {
    std::ofstream binary(base + ".bin", std::ios::binary);
    for (const auto& p : particles) binary.put(static_cast<char>(p.material));
    for (uint8_t code : fate) binary.put(static_cast<char>(code));
    for (int32_t coordinate : coordinates) {
        const auto value = static_cast<uint32_t>(coordinate);
        for (int shift = 0; shift < coordinate_bytes * 8; shift += 8) {
            binary.put(static_cast<char>((value >> shift) & 255));
        }
    }
    binary.write(reinterpret_cast<const char*>(heat.data()), static_cast<std::streamsize>(heat.size()));
    for (const auto& p : particles) {
        const auto mass = std::bit_cast<uint32_t>(static_cast<float>(p.mass));
        for (int shift = 0; shift < 32; shift += 8) binary.put(static_cast<char>((mass >> shift) & 255));
    }
    if (!binary) throw std::runtime_error("Could not write particle replay");
    const double momentum_scale = setup.impactor_mass * orbit.impact_speed;
    const double momentum_error = (end.momentum - start.momentum).norm() / momentum_scale;
    // At head-on contact the orbital angular momentum is zero. Normalize the
    // absolute drift by the impact momentum times one Earth radius in that case.
    const double angular_scale = setup.angle == 0 ? momentum_scale : start.angular.norm();
    const double angular_error = (end.angular - start.angular).norm() / angular_scale;
    std::ofstream json(base + ".json");
    json << std::setprecision(10)
        << "{\n  \"version\": " << (coordinate_bytes == 3 ? 5 : setup.layered ? 4 : 3) << ",\n  \"particleCount\": " << particles.size()
        << ",\n  \"frameCount\": " << times.size()
        << ",\n  \"positionScale\": " << scale
        << ",\n  \"heatReferenceJkg\": " << heat_scale_si
        << ",\n  \"heatCeilingJkg\": " << heat_ceiling_si
        << ",\n  \"timeStartHours\": " << -hours_before
        << ",\n  \"timeEndHours\": " << setup.hours_after
        << ",\n  \"impactAngleDegrees\": " << setup.angle
        << ",\n  \"impactSpeedKmS\": " << orbit.impact_speed * std::sqrt(specific_energy_si) / 1000
        << ",\n  \"coreMassFraction\": " << core_fraction
        << ",\n  \"smoothingLengthKm\": " << spacing * 0.81 * earth_radius_m / 1000
        << ",\n  \"steps\": " << steps
        << ",\n  \"maxRelativeEnergyDrift\": " << largest_error
        << ",\n  \"relativeMomentumDrift\": " << momentum_error
        << ",\n  \"relativeAngularMomentumDrift\": " << angular_error;
    if (setup.layered) {
        std::array<double, 2> newly_bound_mass{};
        std::array<int, 2> newly_bound_count{};
        for (size_t i = 0; i < particles.size(); ++i) {
            if (earlier_fate[i] == 2 && fate[i] < 2) {
                newly_bound_mass[fate[i]] += particles[i].mass;
                ++newly_bound_count[fate[i]];
            }
        }
        json << ",\n  \"impactSpeedEscape\": " << setup.escape_multiplier
            << ",\n  \"crustMassFraction\": " << crust_fraction
            << ",\n  \"fallbackReferenceHours\": " << fallback_reference_hours
            << ",\n  \"newlyBoundMassEarth\": [" << newly_bound_mass[0] << ", " << newly_bound_mass[1] << ']'
            << ",\n  \"newlyBoundParticles\": [" << newly_bound_count[0] << ", " << newly_bound_count[1] << ']'
            << ",\n  \"snapshotHours\": [";
        for (size_t i = 0; i < times.size(); ++i) json << (i == 0 ? "" : ", ") << times[i];
        json << ']';
    }
    json << ",\n  \"massEarthByFateAndMaterial\": [";
    for (size_t i = 0; i < masses.size(); ++i) {
        json << (i == 0 ? "\n" : ",\n") << "    [";
        const size_t material_count = setup.layered ? masses[i].size() : 4;
        for (size_t j = 0; j < material_count; ++j) json << (j == 0 ? "" : ", ") << masses[i][j];
        json << "]";
    }
    json << "\n  ]\n}\n";
    if (!json) throw std::runtime_error("Could not write replay metadata");
}
} // namespace

int main(int argc, char** argv) {
    try {
        const bool merger_run = argc > 1 && std::string_view(argv[1]) == "--merger";
        const bool deep_run = argc > 1 && std::string_view(argv[1]) == "--layered-deep";
        const bool layered_run = deep_run || (argc > 1 && std::string_view(argv[1]) == "--layered");
        if (merger_run || layered_run) { argc--; argv++; }
        if (argc < 2 || argc > (merger_run ? 3 : 4)) {
            throw std::runtime_error("Usage: mercury-impact-solver OUTPUT_BASENAME [SPACING [CHECKPOINT]]\n"
                "       mercury-impact-solver --merger OUTPUT_BASENAME [SPACING]\n"
                "       mercury-impact-solver --layered OUTPUT_BASENAME [SPACING [SPEED_IN_ESCAPE_UNITS]]\n"
                "       mercury-impact-solver --layered-deep OUTPUT_BASENAME [SPACING [SPEED_IN_ESCAPE_UNITS]]");
        }
        auto setup = layered_run ? layered_impact : merger_run ? merger : mercury_impact;
        if (deep_run) setup.escape_multiplier = 2.95;
        if (layered_run && argc == 4) {
            setup.escape_multiplier = std::stod(argv[3]);
            if (!(setup.escape_multiplier > 1 && setup.escape_multiplier <= 3.5)) {
                throw std::runtime_error("Unsupported layered impact speed");
            }
        }
        const double spacing = argc >= 3 ? std::stod(argv[2]) : deep_run ? 0.141 : layered_run ? 0.155 : 0.151;
        if (!(spacing >= 0.12 && spacing <= 0.30)) throw std::runtime_error("Unsupported lattice spacing");
        Sph sph(spacing * 0.81, setup.layered);
        auto venus = create_body(setup.target_mass, 0, spacing, setup.layered);
        auto mercury = create_body(setup.impactor_mass, 1, spacing, setup.layered);
        const double contact_distance = relax(venus, sph, spacing) + relax(mercury, sph, spacing);
        const auto orbit = initial_encounter(setup, contact_distance);
        const double total_mass = setup.target_mass + setup.impactor_mass;
        for (auto& p : venus) {
            p.position -= orbit.position * (setup.impactor_mass / total_mass);
            p.velocity -= orbit.velocity * (setup.impactor_mass / total_mass);
        }
        for (auto& p : mercury) {
            p.position += orbit.position * (setup.target_mass / total_mass);
            p.velocity += orbit.velocity * (setup.target_mass / total_mass);
        }
        venus.insert(venus.end(), mercury.begin(), mercury.end());
        auto& particles = venus;
        const auto start = conserved(particles, sph.softening2());
        const double duration = (hours_before + setup.hours_after) * 3600 / time_seconds;
        const auto times = snapshot_schedule(setup, deep_run ? 2 : 1);
        const int frames = static_cast<int>(times.size());
        const int coordinate_bytes = deep_run ? 3 : 2;
        const double scale = deep_run ? 10000 : setup.layered ? 160 : quantization;
        double limit = sph.forces(particles, true);
        double elapsed = 0, max_error = 0;
        int steps = 0;
        std::vector<int32_t> coordinates;
        std::vector<uint8_t> heat;
        std::vector<uint8_t> earlier_fate;
        coordinates.reserve(particles.size() * frames * 3);
        heat.reserve(particles.size() * frames);
        for (int frame = 0; frame < frames; ++frame) {
            const double target = setup.layered ? (times[frame] + hours_before) * 3600 / time_seconds :
                duration * frame / (frames - 1);
            while (target - elapsed > 1e-10) {
                const double dt = std::min(limit, target - elapsed);
                limit = sph.step(particles, dt);
                elapsed += dt;
                ++steps;
            }
            append_frame(coordinates, particles, scale, coordinate_bytes);
            append_heat(heat, particles, setup.layered);
            if (setup.layered && times[frame] == fallback_reference_hours) {
                find_remnants(particles, spacing, sph.softening2(), earlier_fate);
            }
            const auto state = conserved(particles, sph.softening2());
            max_error = std::max(max_error, std::abs(state.energy - start.energy) / std::abs(start.energy));
            if (frame % 24 == 0) {
                std::cerr << "Frame " << frame << "/" << frames - 1 << ", energy drift " << 100 * max_error << "%\n";
            }
        }
        if (max_error > 0.01) throw std::runtime_error("Impact run exceeded 1% energy drift");
        const auto end = conserved(particles, sph.softening2());
        std::vector<uint8_t> fate;
        const auto masses = find_remnants(particles, spacing, sph.softening2(), fate);
        write_output(argv[1], particles, fate, coordinates, heat, masses, start, end, orbit, setup, times,
            earlier_fate, scale, spacing, max_error, steps, coordinate_bytes);
        if (!layered_run && argc == 4) write_checkpoint(argv[3], particles, fate, setup.hours_after);
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
